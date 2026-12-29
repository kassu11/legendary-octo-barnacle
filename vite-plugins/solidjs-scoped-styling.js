const scopeIds = new Map();

export default function solidJsScopedStyling() {
  return {
    name: "vite-solidjs-scoped-styling",
    transform(src, id) {
      return transform(src, id, message => this.warn(message));
    },
  };
}

// Export for the testing script
export const transform = (src, id, warn = console.warn) => {
  if (id.endsWith(".scoped.jsx")) {
    const hash = localHashFromFilePath(id);
    const attribute = localDataAttributeFromHash(hash);
    return scopeRootMarker(scopeCssVariables(src, hash), "data-scope-root", hash).replace(/(<[^>=+< /"'$]+)|(\$createComponent\([^{]+\{[^}{]*)scoped:\s?true/g, (_, tag, createComponent) => {
      if (tag) {
        return `${tag} ${attribute}`
      } else {
        return `${createComponent}"${attribute}": ""`;
      }
    });
  }
  else if (id.endsWith(".scoped.css")) {
    const hash = localHashFromFilePath(id);
    const attribute = localDataAttributeFromHash(hash);
    const scopingSelector = "[" + attribute + "]";

    // Deprecated syntax, these should be refactored away
    for (const match of src.matchAll(/@layer\s+resize\b/g)) {
      warn(`${id}:${lineNumber(src, match.index)} @layer resize is deprecated, nest the media/container query inside the selector it affects`);
    }

    let returnQuery = "";
    let isCommend = false;
    const attributeScope = [];
    const attributeScopeCharacters = {
      "\"": "\"",
      "'": "'",
      "[": "]",
    };
    let insideNonScopableBlock = 0; // don't scope inside @keyframes or @page (0 == false and higher than 0 means nesting level)

    const length = src.length;
    // Scope all css selectors
    main: for (let start = 0; start < length; start++) {
      // Setup start and end position
      // src.substring(start, end) should be a valid selector, but some extra validation needs to be done after this
      for (var end = start; end < length; end++) {
        // Positions is inside commend block
        // Early exit scoping
        if (isCommend) {
          if (src[end] === "/" && src[end - 1] === "*" && src[end - 2] !== "\\") {
            isCommend = false;
          }
        }
        // Position is either inside attribute or string inside attribute
        // Early exit scoping
        else if (attributeScope.length) {
          // Position ends either attribute or string inside attribute selector
          if (src[end - 1] !== "\\" && src[end] === attributeScopeCharacters[attributeScope.at(-1)]) {
            attributeScope.pop();
          }
          // Position is either nested attribute or string selector
          else if (src[end - 1] !== "\\" && src[end] in attributeScopeCharacters) {
            attributeScope.push(src[end]);
          }
        }
        // Positions starts a commend block
        else if (!isCommend && src[end - 1] !== "\\" && src[end] === "/" && src[end + 1] === "*") {
          isCommend = true;
        }
        // Position starts either attribute or string selector
        else if (src[end - 1] !== "\\" && src[end] in attributeScopeCharacters) {
          attributeScope.push(src[end]);
        }
        // Position is the new best selector start index
        else if ((src[end] === ";" || src[end] === "}") && src[end - 1] !== "\\") {
          // We are inside @page or @keyframes block
          // Because we just hit "}" remove one level of nesting
          if (insideNonScopableBlock && src[end] === "}") insideNonScopableBlock--;

          returnQuery += src.substring(start, end + 1);
          start = end + 1;
        }
        // Position ends selector scope
        else if (src[end] === "{" && src[end - 1] !== "\\") {
          break;
        }
      }

      // End index should always be "{" character position
      // If the end index is same as length we can't possibly have a valid file ending because "}" is missing
      // Don't scope and just add the rest of the file as is
      if (end === length) {
        returnQuery += src.substring(start, end);
        break;
      }

      // Move starting index to first non whitespace character
      for (let i = start; i < end; i++) {
        if (src[i] !== " " && src[i] !== "\n" && src[i] !== "\r") {
          returnQuery += src.substring(start, i);
          start = i;
          break;
        }
      }

      // Line starts with comment block, move start to the end of the comment block
      if (src[start] === "/" && src[start + 1] === "*" && src[start - 1] !== "\\") {
        for (let i = start; i < end; i++) {
          if (src[i] === "/" && src[i - 1] === "*" && src[i - 2] !== "\\") {
            returnQuery += src.substring(start, i + 1);
            start = i + 1;
            break;
          }
        }
      }

      // Move starting index to first non whitespace character
      for (let i = start; i < end; i++) {
        if (src[i] !== " " && src[i] !== "\n" && src[i] !== "\r") {
          returnQuery += src.substring(start, i);
          start = i;
          break;
        }
      }

      // We are inside a block that should never be scoped (@keyframes or @page)
      // Because end index should always be "{" character we can safely deepen the nesting level
      // Early exit untill this block is exited (insideNonScopableBlock hits 0)
      if (insideNonScopableBlock || equalsforwards("@keyframes", src, start) || equalsforwards("@page", src, start)) {
        insideNonScopableBlock++;
        returnQuery += src.substring(start, end + 1);
        start = end;
        continue main;
      }

      // Selector is @media or @container early exit scoping
      if (src[start] === "@") {
        returnQuery += src.substring(start, end + 1);
        start = end;
        continue main;
      }


      let scopeCurrentSelector = true;
      let hasSelector = false;
      let noScopingInsidePseudoSelector = false;
      let isPseudoClass = false;
      const pseudoSelectorScope = [];

      for (let i = start; i < end; i++) {
        // Positions is inside commend block
        // Early exit scoping
        if (isCommend) {
          if (src[i] === "/" && src[i - 1] === "*" && src[i - 2] !== "\\") {
            isCommend = false;
          }
          returnQuery += src[i];
        }
        // Position is either inside attribute or string inside attribute
        // Early exit scoping
        else if (attributeScope.length) {
          // Position ends either attribute or string inside attribute selector
          if (src[i - 1] !== "\\" && src[i] === attributeScopeCharacters[attributeScope.at(-1)]) {
            attributeScope.pop();
          }
          // Position is either nested attribute or string selector
          else if (src[i - 1] !== "\\" && src[i] in attributeScopeCharacters) {
            attributeScope.push(src[i]);
          }
          returnQuery += src[i];
        }
        // Position is inside pseudo class that should not be scoped early exit
        // We don't want :nth-child(3) to become: :nth-child(3[data-k-234234])
        else if (noScopingInsidePseudoSelector) {
          // Check if the pseudo class contains "of" keyword
          // You can now scope inside no scope pseudo selector
          // :nth-child(3 of div[data-k-234234])
          if (equalsBackwards("of ", src, i)) {
            noScopingInsidePseudoSelector = false;
            scopeCurrentSelector = true;
          }
          returnQuery += src[i];
        }
        // Positions starts a commend block
        else if (!isCommend && src[i - 1] !== "\\" && src[i] === "/" && src[i + 1] === "*") {
          isCommend = true;
          returnQuery += src[i];
        }
        // Position starts either attribute or string selector
        else if (src[i - 1] !== "\\" && src[i] in attributeScopeCharacters) {
          // The root marker is already unique to this file, so the compound selector doesn't need scoping
          if (equalsforwards("[data-scope-root]", src, i)) {
            scopeCurrentSelector = false;
          }
          hasSelector = true;
          attributeScope.push(src[i]);
          returnQuery += src[i];
        }
        // Position char ends the current selector
        // Check if we want to scope the selector
        else if (src[i] === " " || src[i] === "," || src[i] === ")" || src[i] === "+" || src[i] === "~" || src[i] === ">" || src[i] === "\n" || src[i] === "\r") {
          if (scopeCurrentSelector && hasSelector) {
            returnQuery += scopingSelector;
          }
          // If selector was already scoped before the pseudo selector no need to rescope the selector
          // This check will just make CSS file little smaller
          if (src[i] === ")") {
            const selectorAlreadyScoped = pseudoSelectorScope.pop();
            scopeCurrentSelector = selectorAlreadyScoped;
          } else {
            scopeCurrentSelector = true;
          }
          hasSelector = false;
          isPseudoClass = false;
          noScopingInsidePseudoSelector = false;
          returnQuery += src[i];
        }
        // No need to scope the current selector because the parent should handle the scoping
        else if (src[i] === "&") {
          scopeCurrentSelector = false
          isPseudoClass = false;
          noScopingInsidePseudoSelector = false;
          returnQuery += src[i];
        }
        // Selector contains pseudo selector with arguments
        // Scope the pseudo selectors insides if they need it
        else if (isPseudoClass && src[i] === "(") {
          pseudoSelectorScope.push(scopeCurrentSelector);
          // These pseudo classes don't take classes as input so don't scope them
          // We don't want :nth-child(3) to become: :nth-child(3[data-k-234234])
          // NOTE: nth-child can take selectors with the "of" keyword
          if (equalsBackwards("child(", src, i) || equalsBackwards("type(", src, i) || equalsBackwards(":dir(", src, i)) {
            noScopingInsidePseudoSelector = true;
            scopeCurrentSelector = false;
          }
          // Pseudo class that we want to scope could be :has, :where: :is, :not etc.
          else {
            scopeCurrentSelector = true
          }
          hasSelector = false;
          returnQuery += src[i];
        }
        // Position start normal pseudo selector or pseudo selector with arguments
        // args: :not(.class) no args: :hover
        else if (src[i] === ":") {
          // Don't scope :root, if there are any other pseudo selectors that you should not scope add them here
          if (!equalsforwards(":root", src, i) && scopeCurrentSelector) {
            returnQuery += scopingSelector;
          }
          scopeCurrentSelector = false;
          isPseudoClass = true;
          returnQuery += src[i];
        }
        // Selector is prefixed with "_" don't scope the selector
        else if (hasSelector === false && src[i] === "_") {
          scopeCurrentSelector = false;
        }
        // Position should have ".", "#", and rest of UTF-8 characters
        else {
          hasSelector = true;
          returnQuery += src[i];
        }
      }


      if (scopeCurrentSelector && hasSelector) {
        returnQuery += scopingSelector;
      }
      returnQuery += "{"

      start = end;
    }

    // Scope all animation keyframe names
    const names = [];
    returnQuery.matchAll(/@keyframes +([^{]+)/g).forEach(([, name]) => names.push(name.trim()));

    names.forEach(name => {
      const regex = new RegExp(`(\\s|:)${name}(\\s|{|;|,)`, "g");
      returnQuery = returnQuery.replace(regex, (_, a, b) => {
        // Remove "_" from keyframe names
        if (name.startsWith("_")) return a + name.substring(1) + b;
        // Scope keyframe name
        return `${a}${name}-${hash}${b}`;
      });
    });

    return scopeRootMarker(scopeCssVariables(returnQuery, hash), "[data-scope-root]", hash);
  }
};

// Replace the "--scoped" prefix of css variable names with the file hash
// --scoped-color becomes --_5k-color
const scopeCssVariables = (src, hash) => src.replace(/(?<![\w-])--scoped/g, `--${hash}`);

// Replace the root marker attribute with a file specific attribute
// <div data-scope-root> becomes <div _5k_> and [data-scope-root] becomes [_5k_]
// The class of the root stays free to be replaced by the parent, and the parent's CSS can't reach the child's root marker
const scopeRootMarker = (src, marker, hash) => src.replaceAll(marker, marker.replace("data-scope-root", `${hash}_`));

const lineNumber = (src, index) => src.substring(0, index).split("\n").length;

const equalsBackwards = (string, string2, index) => {
  return equalsforwards(string, string2, index - (string.length - 1));
}

const equalsforwards = (string, string2, index) => {
  for (let i = 0; i < string.length; i++) {
    if (string2[i + index] !== string[i]) {
      return false;
    }
  }

  return true;
}

const removeFileType = filePath => filePath.replace(/\.[^.]+$/, "");

// Every file gets the next free number, so two files can't share an id
// The ids are only stable while the process runs
function scopeIdFromPath(filePath) {
  if (!scopeIds.has(filePath)) scopeIds.set(filePath, "_" + scopeIds.size.toString(36));
  return scopeIds.get(filePath);
}

function localDataAttributeFromHash(hash) {
  // if (process.env.NODE_ENV !== "production") {
  //   return "data-vite-dev-path=\"" + hash + "\"";
  // }

  return hash;
}

function localHashFromFilePath(filePath) {
  // if (process.env.NODE_ENV !== "production") {
  //   return removeFileType(removeFileType(filePath)).split("/src/")[1];
  // }

  // First remove .jsx .tsx etc.
  // Then remove .scoped
  return scopeIdFromPath(removeFileType(removeFileType(filePath)));
}
