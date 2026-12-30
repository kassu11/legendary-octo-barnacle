import { Show, splitProps } from "solid-js";

/*
 * All application icons.
 *
 * Every icon forwards its props to the root <svg>, so custom attributes (class, style, scoped, data-*, event handlers, ...)
 * can be passed directly to the icon. Passed props override the icon defaults.
 *
 * Icons are decorative by default (aria-hidden="true").
 * Passing a `title`, `aria-label` or `aria-labelledby` makes the icon an accessible image (role="img") instead.
 */
function Svg(props) {
  const [local, attributes] = splitProps(props, ["title", "children"]);
  const labelled = () => Boolean(local.title || attributes["aria-label"] || attributes["aria-labelledby"]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      focusable="false"
      aria-hidden={labelled() ? undefined : "true"}
      role={labelled() ? "img" : undefined}
      {...attributes}
    >
      <Show when={local.title}>
        <title>{local.title}</title>
      </Show>
      {local.children}
    </svg>
  );
}

// Outline icons. Paths are based on Lucide icons (ISC license)
function OutlineSvg(props) {
  return (
    <Svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" {...props} />
  );
}


// ---------- Brands ----------

export const AnilistIcon = props => (
  <Svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 2.95 24 18.1" {...props}>
    <path d="M24 17.53v2.421c0 .71-.391 1.101-1.1 1.101h-5l-.057-.165L11.84 3.736c.106-.502.46-.788 1.053-.788h2.422c.71 0 1.1.391 1.1 1.1v12.38H22.9c.71 0 1.1.392 1.1 1.101zM11.034 2.947l6.337 18.104h-4.918l-1.052-3.131H6.019l-1.077 3.131H0L6.361 2.948h4.673zm-.66 10.96-1.69-5.014-1.541 5.015h3.23z" />
  </Svg>
);

export const MyAnimeListIcon = props => (
  <Svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 7.19 24 9.63" {...props}>
    <path d="M8.273 7.247v8.423l-2.103-.003v-5.216l-2.03 2.404-1.989-2.458-.02 5.285H.001L0 7.247h2.203l1.865 2.545 2.015-2.546 2.19.001zm8.628 2.069l.025 6.335h-2.365l-.008-2.871h-2.8c.07.499.21 1.266.417 1.779.155.381.298.751.583 1.128l-1.705 1.125c-.349-.636-.622-1.337-.878-2.082a9.296 9.296 0 0 1-.507-2.179c-.085-.75-.097-1.471.107-2.212a3.908 3.908 0 0 1 1.161-1.866c.313-.293.749-.5 1.1-.687.351-.187.743-.264 1.107-.359a7.405 7.405 0 0 1 1.191-.183c.398-.034 1.107-.066 2.39-.028l.545 1.749H14.51c-.593.008-.878.001-1.341.209a2.236 2.236 0 0 0-1.278 1.92l2.663.033.038-1.81h2.309zm3.992-2.099v6.627l3.107.032-.43 1.775h-4.807V7.187l2.13.03z" />
  </Svg>
);


// ---------- Media list status ----------

export const CheckIcon = props => (
  <Svg viewBox="0 65.1 512 381.8" {...props}>
    <path fill="currentColor" d="M173.898 439.404l-166.4-166.4c-9.997-9.997-9.997-26.206 0-36.204l36.203-36.204c9.997-9.998 26.207-9.998 36.204 0L192 312.69 432.095 72.596c9.997-9.997 26.207-9.997 36.204 0l36.203 36.204c9.997 9.997 9.997 26.206 0 36.204l-294.4 294.401c-9.998 9.997-26.207 9.997-36.204-.001z" />
  </Svg>
);

export const PlayIcon = props => (
  // Square viewBox with the extra width on the left, so the triangle sits 1/16 right of center to look optically centered.
  <Svg viewBox="-64 0 512 512" {...props}>
    <path fill="currentColor" d="M424.4 214.7L72.4 6.6C43.8-10.3 0 6.1 0 47.9V464c0 37.5 40.7 60.1 72.4 41.3l352-208c31.4-18.5 31.5-64.1 0-82.6z" />
  </Svg>
);

export const PauseIcon = props => (
  <Svg viewBox="6 5 12 14" {...props}>
    <path d="M0 0h24v24H0z" fill="none" />
    <rect width="4" height="14" x="6" y="5" fill="currentColor" rx="1" />
    <rect width="4" height="14" x="14" y="5" fill="currentColor" rx="1" />
  </Svg>
);

export const CalendarIcon = props => (
  <Svg viewBox="0 0 448 512" {...props}>
    <path fill="currentColor" d="M12 192h424c6.6 0 12 5.4 12 12v260c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V204c0-6.6 5.4-12 12-12zm436-44v-36c0-26.5-21.5-48-48-48h-48V12c0-6.6-5.4-12-12-12h-40c-6.6 0-12 5.4-12 12v52H160V12c0-6.6-5.4-12-12-12h-40c-6.6 0-12 5.4-12 12v52H48C21.5 64 0 85.5 0 112v36c0 6.6 5.4 12 12 12h424c6.6 0 12-5.4 12-12z" />
  </Svg>
);

export const RepeatIcon = props => (
  <Svg viewBox="0 0 512 512" {...props}>
    <path fill="currentColor" d="M256.455 8c66.269.119 126.437 26.233 170.859 68.685l35.715-35.715C478.149 25.851 504 36.559 504 57.941V192c0 13.255-10.745 24-24 24H345.941c-21.382 0-32.09-25.851-16.971-40.971l41.75-41.75c-30.864-28.899-70.801-44.907-113.23-45.273-92.398-.798-170.283 73.977-169.484 169.442C88.764 348.009 162.184 424 256 424c41.127 0 79.997-14.678 110.629-41.556 4.743-4.161 11.906-3.908 16.368.553l39.662 39.662c4.872 4.872 4.631 12.815-.482 17.433C378.202 479.813 319.926 504 256 504 119.034 504 8.001 392.967 8 256.002 7.999 119.193 119.646 7.755 256.455 8z" />
  </Svg>
);

export const TrashIcon = props => (
  <Svg viewBox="96 48 448 528" {...props}>
    <path d="M0 0h640v640H0z" fill="none" />
    <path fill="currentColor" d="M232.7 69.9L224 96h-96c-17.7 0-32 14.3-32 32s14.3 32 32 32h384c17.7 0 32-14.3 32-32s-14.3-32-32-32h-96l-8.7-26.1C402.9 56.8 390.7 48 376.9 48H263.1c-13.8 0-26 8.8-30.4 21.9M512 208H128l21.1 323.1c1.6 25.3 22.6 44.9 47.9 44.9h246c25.3 0 46.3-19.6 47.9-44.9z" />
  </Svg>
);


// ---------- Actions ----------

export const EditIcon = props => (
  <Svg viewBox="-0.01 0.01 512.01 511.99" {...props}>
    <path fill="currentColor" d="M290.74 93.24l128.02 128.02-277.99 277.99-114.14 12.6C11.35 513.54-1.56 500.62.14 485.34l12.7-114.22 277.9-277.88zm207.2-19.06l-60.11-60.11c-18.75-18.75-49.16-18.75-67.91 0l-56.55 56.55 128.02 128.02 56.55-56.55c18.75-18.76 18.75-49.16 0-67.91z" />
  </Svg>
);

export const HeartIcon = props => (
  <Svg viewBox="-0.01 31.97 512.01 448.01" {...props}>
    <path fill="currentColor" d="M462.3 62.6C407.5 15.9 326 24.3 275.7 76.2L256 96.5l-19.7-20.3C186.1 24.3 104.5 15.9 49.7 62.6c-62.8 53.6-66.1 149.8-9.9 207.9l193.5 199.8c12.5 12.9 32.8 12.9 45.3 0l193.5-199.8c56.3-58.1 53-154.3-9.8-207.9z" />
  </Svg>
);

export const StarIcon = props => (
  <Svg viewBox="0 0 576 512" {...props}>
    <path fill="currentColor" d="M259.3 17.8L194 150.2 47.9 171.5c-26.2 3.8-36.7 36.1-17.7 54.6l105.7 103-25 145.5c-4.5 26.3 23.2 46 46.4 33.7L288 439.6l130.7 68.7c23.2 12.2 50.9-7.4 46.4-33.7l-25-145.5 105.7-103c19-18.5 8.5-50.8-17.7-54.6L382 150.2 316.7 17.8c-11.7-23.6-45.6-23.9-57.4 0z" />
  </Svg>
);

export const ThumbUpIcon = props => (
  <Svg viewBox="0 0 512 512" {...props}>
    <path fill="currentColor" d="M104 224H24c-13.255 0-24 10.745-24 24v240c0 13.255 10.745 24 24 24h80c13.255 0 24-10.745 24-24V248c0-13.255-10.745-24-24-24zM64 472c-13.255 0-24-10.745-24-24s10.745-24 24-24 24 10.745 24 24-10.745 24-24 24zM384 81.452c0 42.416-25.97 66.208-33.277 94.548h101.723c33.397 0 59.397 27.746 59.553 58.098.084 17.938-7.546 37.249-19.439 49.197l-.11.11c9.836 23.337 8.237 56.037-9.308 79.469 8.681 25.895-.069 57.704-16.382 74.757 4.298 17.598 2.244 32.575-6.148 44.632C440.202 511.587 389.616 512 346.839 512l-2.845-.001c-48.287-.017-87.806-17.598-119.56-31.725-15.957-7.099-36.821-15.887-52.651-16.178-6.54-.12-11.783-5.457-11.783-11.998v-213.77c0-3.2 1.282-6.271 3.558-8.521 39.614-39.144 56.648-80.587 89.117-113.111 14.804-14.832 20.188-37.236 25.393-58.902C282.515 39.293 291.817 0 312 0c24 0 72 8 72 81.452z" />
  </Svg>
);

export const ThumbDownIcon = props => (
  <Svg viewBox="0 0 512 512" {...props}>
    <path fill="currentColor" d="M0 56v240c0 13.255 10.745 24 24 24h80c13.255 0 24-10.745 24-24V56c0-13.255-10.745-24-24-24H24C10.745 32 0 42.745 0 56zm40 200c0-13.255 10.745-24 24-24s24 10.745 24 24-10.745 24-24 24-24-10.745-24-24zm272 256c-20.183 0-29.485-39.293-33.931-57.795-5.206-21.666-10.589-44.07-25.393-58.902-32.469-32.524-49.503-73.967-89.117-113.111a11.98 11.98 0 0 1-3.558-8.521V59.901c0-6.541 5.243-11.878 11.783-11.998 15.831-.29 36.694-9.079 52.651-16.178C256.189 17.598 295.709.017 343.995 0h2.844c42.777 0 93.363.413 113.774 29.737 8.392 12.057 10.446 27.034 6.148 44.632 16.312 17.053 25.063 48.863 16.382 74.757 17.544 23.432 19.143 56.132 9.308 79.469l.11.11c11.893 11.949 19.523 31.259 19.439 49.197-.156 30.352-26.157 58.098-59.553 58.098H350.723C358.03 364.34 384 388.132 384 430.548 384 504 336 512 312 512z" />
  </Svg>
);

export const CommentIcon = props => (
  <Svg viewBox="0 0 512 512" {...props}>
    <path fill="currentColor" d="M256 32C114.6 32 0 125.1 0 240c0 49.6 21.4 95 57 130.7C44.5 421.1 2.7 466 2.2 466.5c-2.2 2.3-2.8 5.7-1.5 8.7S4.8 480 8 480c66.3 0 116-31.8 140.6-51.4 32.7 12.3 69 19.4 107.4 19.4 141.4 0 256-93.1 256-208S397.4 32 256 32z" />
  </Svg>
);

export const LinkIcon = props => (
  <Svg viewBox="0 0 512 512" {...props}>
    <path fill="currentColor" d="M326.612 185.391c59.747 59.809 58.927 155.698.36 214.59-.11.12-.24.25-.36.37l-67.2 67.2c-59.27 59.27-155.699 59.262-214.96 0-59.27-59.26-59.27-155.7 0-214.96l37.106-37.106c9.84-9.84 26.786-3.3 27.294 10.606.648 17.722 3.826 35.527 9.69 52.721 1.986 5.822.567 12.262-3.783 16.612l-13.087 13.087c-28.026 28.026-28.905 73.66-1.155 101.96 28.024 28.579 74.086 28.749 102.325.51l67.2-67.19c28.191-28.191 28.073-73.757 0-101.83-3.701-3.694-7.429-6.564-10.341-8.569a16.037 16.037 0 0 1-6.947-12.606c-.396-10.567 3.348-21.456 11.698-29.806l21.054-21.055c5.521-5.521 14.182-6.199 20.584-1.731a152.482 152.482 0 0 1 20.522 17.197zM467.547 44.449c-59.261-59.262-155.69-59.27-214.96 0l-67.2 67.2c-.12.12-.25.25-.36.37-58.566 58.892-59.387 154.781.36 214.59a152.454 152.454 0 0 0 20.521 17.196c6.402 4.468 15.064 3.789 20.584-1.731l21.054-21.055c8.35-8.35 12.094-19.239 11.698-29.806a16.037 16.037 0 0 0-6.947-12.606c-2.912-2.005-6.64-4.875-10.341-8.569-28.073-28.073-28.191-73.639 0-101.83l67.2-67.19c28.239-28.239 74.3-28.069 102.325.51 27.75 28.3 26.872 73.934-1.155 101.96l-13.087 13.087c-4.35 4.35-5.769 10.79-3.783 16.612 5.864 17.194 9.042 34.999 9.69 52.721.509 13.906 17.454 20.446 27.294 10.606l37.106-37.106c59.271-59.259 59.271-155.699.001-214.959z" />
  </Svg>
);

export const ExternalLinkIcon = props => (
  <Svg viewBox="4 3 17 17" {...props}>
    <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 5H8.2c-1.12 0-1.68 0-2.108.218a2 2 0 0 0-.874.874C5 6.52 5 7.08 5 8.2v7.6c0 1.12 0 1.68.218 2.108a2 2 0 0 0 .874.874c.427.218.987.218 2.105.218h7.606c1.118 0 1.677 0 2.104-.218c.377-.192.683-.498.875-.874c.218-.428.218-.987.218-2.105V14m1-5V4m0 0h-5m5 0l-7 7" />
  </Svg>
);

export const UserSearchIcon = props => (
  <Svg viewBox="0 0 24 24" {...props}>
    <path d="M0 0h24v24H0z" fill="none" />
    <g fill="none">
      <path fill="currentColor" d="M15.47 7.99a5.4 5.4 0 1 1-10.79 0a5.4 5.4 0 0 1 10.8 0" opacity=".2" />
      <path fill="currentColor" d="M16.93 21.84H1.78a8.4 8.4 0 0 1 8.3-8.46c1.96 0 4.2.82 5.87 2.34L14.8 17.9s.74 1.66 2.13 3.94" opacity=".2" />
      <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15.47 7.99a5.4 5.4 0 0 1-5.4 5.4a5.4 5.4 0 1 1 5.4-5.4" />
      <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M1.78 21.68a8.3 8.3 0 0 1 11.28-7.74m7.3 6.68l1.88 1.87m-.98-4.36a3.2 3.2 0 0 1-3.2 3.2a3.2 3.2 0 1 1 3.2-3.2" />
    </g>
  </Svg>
);

export const GitBranchIcon = props => (
  <Svg width="1em" height="1em" viewBox="0 0 16 16" {...props}>
    <path d="M0 0h16v16H0z" fill="none" />
    <path fill="currentColor" fill-rule="evenodd" d="M11.5 4.5a1 1 0 1 0 0-2a1 1 0 0 0 0 2m2.5-1a2.5 2.5 0 0 1-1.872 2.42A3.5 3.5 0 0 1 8.75 8.5h-1.5a2 2 0 0 0-1.965 1.626a2.501 2.501 0 1 1-1.535-.011v-4.23a2.501 2.501 0 1 1 1.5 0v1.742a3.5 3.5 0 0 1 2-.627h1.5a2 2 0 0 0 1.823-1.177A2.5 2.5 0 1 1 14 3.5m-8.5 9a1 1 0 1 1-2 0a1 1 0 0 1 2 0m0-9a1 1 0 1 1-2 0a1 1 0 0 1 2 0" clip-rule="evenodd" />
  </Svg>
);

export const ArrowRightIcon = props => (
  <Svg width="0.5em" height="1em" viewBox="0 0 12 24" {...props}>
    <path d="M0 0h12v24H0z" fill="none" />
    <path fill="currentColor" fill-rule="evenodd" d="M10.157 12.711L4.5 18.368l-1.414-1.414l4.95-4.95l-4.95-4.95L4.5 5.64l5.657 5.657a1 1 0 0 1 0 1.414" />
  </Svg>
);


// ---------- Form controls ----------

export const PlusIcon = props => (
  <Svg width="1em" height="1em" viewBox="0 0 24 24" {...props}>
    <path d="M0 0h24v24H0z" fill="none" />
    <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" d="M12 20v-8m0 0V4m0 8h8m-8 0H4" />
  </Svg>
);

export const MinusIcon = props => (
  <Svg width="1em" height="1em" viewBox="0 0 24 24" {...props}>
    <path d="M0 0h24v24H0z" fill="none" />
    <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" d="M20 12H4" />
  </Svg>
);

export const SortAlphabetAscendingIcon = props => (
  <Svg viewBox="0 0 448 512" {...props}>
    <path d="M0 0h448v512H0z" fill="none" />
    <path fill="currentColor" d="M176 352h-48V48a16 16 0 0 0-16-16H80a16 16 0 0 0-16 16v304H16c-14.19 0-21.36 17.24-11.29 27.31l80 96a16 16 0 0 0 22.62 0l80-96C197.35 369.26 190.22 352 176 352m240-64H288a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h56l-61.26 70.45A32 32 0 0 0 272 446.37V464a16 16 0 0 0 16 16h128a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16h-56l61.26-70.45A32 32 0 0 0 432 321.63V304a16 16 0 0 0-16-16m31.06-85.38l-59.27-160A16 16 0 0 0 372.72 32h-41.44a16 16 0 0 0-15.07 10.62l-59.27 160A16 16 0 0 0 272 224h24.83a16 16 0 0 0 15.23-11.08l4.42-12.92h71l4.41 12.92A16 16 0 0 0 407.16 224H432a16 16 0 0 0 15.06-21.38M335.61 144L352 96l16.39 48z" />
  </Svg>
);

export const SortAlphabetDescendingIcon = props => (
  <Svg viewBox="0 0 448 512" {...props}>
    <path d="M0 0h448v512H0z" fill="none" />
    <path fill="currentColor" d="M176 352h-48V48a16 16 0 0 0-16-16H80a16 16 0 0 0-16 16v304H16c-14.19 0-21.36 17.24-11.29 27.31l80 96a16 16 0 0 0 22.62 0l80-96C197.35 369.26 190.22 352 176 352m112-128h128a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16h-56l61.26-70.45A32 32 0 0 0 432 65.63V48a16 16 0 0 0-16-16H288a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h56l-61.26 70.45A32 32 0 0 0 272 190.37V208a16 16 0 0 0 16 16m159.06 234.62l-59.27-160A16 16 0 0 0 372.72 288h-41.44a16 16 0 0 0-15.07 10.62l-59.27 160A16 16 0 0 0 272 480h24.83a16 16 0 0 0 15.23-11.08l4.42-12.92h71l4.41 12.92A16 16 0 0 0 407.16 480H432a16 16 0 0 0 15.06-21.38M335.61 400L352 352l16.39 48z" />
  </Svg>
);

export const SortNumericAscendingIcon = props => (
  <Svg viewBox="0 0 448 512" {...props}>
    <path d="M0 0h448v512H0z" fill="none" />
    <path fill="currentColor" d="M304 96h16v64h-16a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h96a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16h-16V48a16 16 0 0 0-16-16h-48a16 16 0 0 0-14.29 8.83l-16 32A16 16 0 0 0 304 96m26.15 162.91a79 79 0 0 0-55 54.17c-14.25 51.05 21.21 97.77 68.85 102.53a84 84 0 0 1-20.85 12.91c-7.57 3.4-10.8 12.47-8.18 20.34l9.9 20c2.87 8.63 12.53 13.49 20.9 9.91c58-24.76 86.25-61.61 86.25-132V336c-.02-51.21-48.4-91.34-101.85-77.09zM352 356a20 20 0 1 1 20-20a20 20 0 0 1-20 20m-176-4h-48V48a16 16 0 0 0-16-16H80a16 16 0 0 0-16 16v304H16c-14.19 0-21.36 17.24-11.29 27.31l80 96a16 16 0 0 0 22.62 0l80-96C197.35 369.26 190.22 352 176 352" />
  </Svg>
);

export const SortNumericDescendingIcon = props => (
  <Svg viewBox="0 0 448 512" {...props}>
    <path d="M0 0h448v512H0z" fill="none" />
    <path fill="currentColor" d="M176 352h-48V48a16 16 0 0 0-16-16H80a16 16 0 0 0-16 16v304H16c-14.19 0-21.36 17.24-11.29 27.31l80 96a16 16 0 0 0 22.62 0l80-96C197.35 369.26 190.22 352 176 352m224 64h-16V304a16 16 0 0 0-16-16h-48a16 16 0 0 0-14.29 8.83l-16 32A16 16 0 0 0 304 352h16v64h-16a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h96a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16M330.17 34.91a79 79 0 0 0-55 54.17c-14.27 51.05 21.19 97.77 68.83 102.53a84 84 0 0 1-20.85 12.91c-7.57 3.4-10.8 12.47-8.18 20.34l9.9 20c2.87 8.63 12.53 13.49 20.9 9.91c58-24.77 86.25-61.61 86.25-132V112c-.02-51.21-48.4-91.34-101.85-77.09M352 132a20 20 0 1 1 20-20a20 20 0 0 1-20 20" />
  </Svg>
);


// ---------- Notifications ----------

export const SuccessIcon = props => (
  <Svg width="1em" height="1em" viewBox="0 0 48 48" {...props}>
    <path d="M0 0h48v48H0z" fill="none" />
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4">
      <path d="m24 4l5.253 3.832l6.503-.012l1.997 6.188l5.268 3.812L41 24l2.021 6.18l-5.268 3.812l-1.997 6.188l-6.503-.012L24 44l-5.253-3.832l-6.503.012l-1.997-6.188l-5.268-3.812L7 24l-2.021-6.18l5.268-3.812l1.997-6.188l6.503.012z" />
      <path d="m17 24l5 5l10-10" />
    </g>
  </Svg>
);

export const ErrorIcon = props => (
  <Svg width="1em" height="1em" viewBox="0 0 512 512" {...props}>
    <path d="M0 0h512v512H0z" fill="none" />
    <path fill="currentColor" fill-rule="evenodd" d="M256 42.667c117.803 0 213.334 95.53 213.334 213.333S373.803 469.334 256 469.334S42.667 373.803 42.667 256S138.197 42.667 256 42.667m0 42.667c-94.1 0-170.666 76.565-170.666 170.666c0 94.102 76.565 170.667 170.666 170.667c94.102 0 170.667-76.565 170.667-170.667c0-94.101-76.565-170.666-170.667-170.666m48.918 91.584l30.165 30.165L286.166 256l48.917 48.918l-30.165 30.165L256 286.166l-48.917 48.917l-30.165-30.165L225.835 256l-48.917-48.917l30.165-30.165L256 225.835z" />
  </Svg>
);

export const InfoIcon = props => (
  <Svg width="1em" height="1em" viewBox="0 0 24 24" {...props}>
    <path d="M0 0h24v24H0z" fill="none" />
    <path fill="currentColor" d="M12.713 16.713Q13 16.425 13 16v-4q0-.425-.288-.712T12 11t-.712.288T11 12v4q0 .425.288.713T12 17t.713-.288m0-8Q13 8.425 13 8t-.288-.712T12 7t-.712.288T11 8t.288.713T12 9t.713-.288M12 22q-2.075 0-3.9-.788t-3.175-2.137T2.788 15.9T2 12t.788-3.9t2.137-3.175T8.1 2.788T12 2t3.9.788t3.175 2.137T21.213 8.1T22 12t-.788 3.9t-2.137 3.175t-3.175 2.138T12 22m0-2q3.35 0 5.675-2.325T20 12t-2.325-5.675T12 4T6.325 6.325T4 12t2.325 5.675T12 20m0-8" />
  </Svg>
);

export const WarningIcon = props => (
  <Svg width="1em" height="1em" viewBox="0 0 16 16" {...props}>
    <path d="M0 0h16v16H0z" fill="none" />
    <path fill="currentColor" fill-rule="evenodd" d="M8.429 2.746a.5.5 0 0 0-.858 0L1.58 12.743a.5.5 0 0 0 .429.757h11.984a.5.5 0 0 0 .43-.757zm-2.144-.77C7.06.68 8.939.68 9.715 1.975l5.993 9.996c.799 1.333-.161 3.028-1.716 3.028H2.008C.453 15-.507 13.305.292 11.972l5.993-9.997ZM9 11.5a1 1 0 1 1-2 0a1 1 0 0 1 2 0m-.25-5.75a.75.75 0 0 0-1.5 0v3a.75.75 0 0 0 1.5 0z" clip-rule="evenodd" />
  </Svg>
);


// ---------- User statistics ----------

export const TvIcon = props => (
  <Svg viewBox="0 0 640 512" {...props}>
    <path fill="currentColor" d="M592 0H48C21.5 0 0 21.5 0 48v320c0 26.5 21.5 48 48 48h245.1v32h-160c-17.7 0-32 14.3-32 32s14.3 32 32 32h384c17.7 0 32-14.3 32-32s-14.3-32-32-32h-160v-32H592c26.5 0 48-21.5 48-48V48c0-26.5-21.5-48-48-48zm-16 352H64V64h512v288z" />
  </Svg>
);

export const BookIcon = props => (
  <Svg viewBox="0 0 448 512" {...props}>
    <path fill="currentColor" d="M448 360V24c0-13.3-10.7-24-24-24H96C43 0 0 43 0 96v320c0 53 43 96 96 96h328c13.3 0 24-10.7 24-24v-16c0-7.5-3.5-14.3-8.9-18.7-4.2-15.4-4.2-59.3 0-74.7 5.4-4.3 8.9-11.1 8.9-18.6zM128 134c0-3.3 2.7-6 6-6h212c3.3 0 6 2.7 6 6v20c0 3.3-2.7 6-6 6H134c-3.3 0-6-2.7-6-6v-20zm0 64c0-3.3 2.7-6 6-6h212c3.3 0 6 2.7 6 6v20c0 3.3-2.7 6-6 6H134c-3.3 0-6-2.7-6-6v-20zm253.4 250H96c-17.7 0-32-14.3-32-32 0-17.6 14.4-32 32-32h285.4c-1.9 17.1-1.9 46.9 0 64z" />
  </Svg>
);

export const BookOpenIcon = props => (
  <Svg viewBox="0 0 576 512" {...props}>
    <path fill="currentColor" d="M542.22 32.05c-54.8 3.11-163.72 14.43-230.96 55.59-4.64 2.84-7.27 7.89-7.27 13.17v363.87c0 11.55 12.63 18.85 23.28 13.49 69.18-34.82 169.23-44.32 218.7-46.92 16.89-.89 30.02-14.43 30.02-30.66V62.75c.01-17.71-15.35-31.74-33.77-30.7zM264.73 87.64C197.5 46.48 88.58 35.17 33.78 32.05 15.36 31.01 0 45.04 0 62.75V400.6c0 16.24 13.13 29.78 30.02 30.66 49.49 2.6 149.59 12.11 218.77 46.95 10.62 5.35 23.21-1.94 23.21-13.46V100.63c0-5.29-2.62-10.14-7.27-12.99z" />
  </Svg>
);

export const BookmarkIcon = props => (
  <Svg viewBox="0 0 384 512" {...props}>
    <path fill="currentColor" d="M0 512V48C0 21.49 21.49 0 48 0h288c26.51 0 48 21.49 48 48v464L192 400 0 512z" />
  </Svg>
);

export const HourglassIcon = props => (
  <Svg viewBox="0 0 384 512" {...props}>
    <path fill="currentColor" d="M360 64c13.255 0 24-10.745 24-24V24c0-13.255-10.745-24-24-24H24C10.745 0 0 10.745 0 24v16c0 13.255 10.745 24 24 24 0 90.965 51.016 167.734 120.842 192C75.016 280.266 24 357.035 24 448c-13.255 0-24 10.745-24 24v16c0 13.255 10.745 24 24 24h336c13.255 0 24-10.745 24-24v-16c0-13.255-10.745-24-24-24 0-90.965-51.016-167.734-120.842-192C308.984 231.734 360 154.965 360 64z" />
  </Svg>
);

export const PercentIcon = props => (
  <Svg viewBox="0 0 384 512" {...props}>
    <path fill="currentColor" d="M109.25 173.25c24.99-24.99 24.99-65.52 0-90.51-24.99-24.99-65.52-24.99-90.51 0-24.99 24.99-24.99 65.52 0 90.51 25 25 65.52 25 90.51 0zm256 165.49c-24.99-24.99-65.52-24.99-90.51 0-24.99 24.99-24.99 65.52 0 90.51 24.99 24.99 65.52 24.99 90.51 0 25-24.99 25-65.51 0-90.51zm-1.94-231.43l-22.62-22.62c-12.5-12.5-32.76-12.5-45.25 0L20.69 359.44c-12.5 12.5-12.5 32.76 0 45.25l22.62 22.62c12.5 12.5 32.76 12.5 45.25 0l274.75-274.75c12.5-12.49 12.5-32.75 0-45.25z" />
  </Svg>
);

export const DivideIcon = props => (
  <Svg viewBox="0 0 448 512" {...props}>
    <path fill="currentColor" d="M224 352c-35.35 0-64 28.65-64 64s28.65 64 64 64 64-28.65 64-64-28.65-64-64-64zm0-192c35.35 0 64-28.65 64-64s-28.65-64-64-64-64 28.65-64 64 28.65 64 64 64zm192 48H32c-17.67 0-32 14.33-32 32v32c0 17.67 14.33 32 32 32h384c17.67 0 32-14.33 32-32v-32c0-17.67-14.33-32-32-32z" />
  </Svg>
);


// ---------- Score emojis ----------

export const HappyFaceIcon = props => (
  <Svg viewBox="0 0 24 24" fill="none" {...props}>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM8.39747 15.5534C8.64413 15.2206 9.11385 15.1508 9.44661 15.3975C10.175 15.9373 11.0541 16.25 12 16.25C12.9459 16.25 13.825 15.9373 14.5534 15.3975C14.8862 15.1508 15.3559 15.2206 15.6025 15.5534C15.8492 15.8862 15.7794 16.3559 15.4466 16.6025C14.4742 17.3233 13.285 17.75 12 17.75C10.715 17.75 9.5258 17.3233 8.55339 16.6025C8.22062 16.3559 8.15082 15.8862 8.39747 15.5534ZM16 10.5C16 11.3284 15.5523 12 15 12C14.4477 12 14 11.3284 14 10.5C14 9.67157 14.4477 9 15 9C15.5523 9 16 9.67157 16 10.5ZM9 12C9.55228 12 10 11.3284 10 10.5C10 9.67157 9.55228 9 9 9C8.44772 9 8 9.67157 8 10.5C8 11.3284 8.44772 12 9 12Z" fill="currentColor" />
  </Svg>
);

export const NeutralFaceIcon = props => (
  <Svg viewBox="0 0 24 24" fill="none" {...props}>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM8.25 16C8.25 15.5858 8.58579 15.25 9 15.25H15C15.4142 15.25 15.75 15.5858 15.75 16C15.75 16.4142 15.4142 16.75 15 16.75H9C8.58579 16.75 8.25 16.4142 8.25 16ZM10 10.5C10 11.3284 9.55228 12 9 12C8.44772 12 8 11.3284 8 10.5C8 9.67157 8.44772 9 9 9C9.55228 9 10 9.67157 10 10.5ZM15 12C15.5523 12 16 11.3284 16 10.5C16 9.67157 15.5523 9 15 9C14.4477 9 14 9.67157 14 10.5C14 11.3284 14.4477 12 15 12Z" fill="currentColor" />
  </Svg>
);

export const SadFaceIcon = props => (
  <Svg viewBox="0 0 24 24" fill="none" {...props}>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM15 12C15.5523 12 16 11.3284 16 10.5C16 9.67157 15.5523 9 15 9C14.4477 9 14 9.67157 14 10.5C14 11.3284 14.4477 12 15 12ZM10 10.5C10 11.3284 9.55228 12 9 12C8.44772 12 8 11.3284 8 10.5C8 9.67157 8.44772 9 9 9C9.55228 9 10 9.67157 10 10.5ZM8.39747 17.4466C8.64413 17.7794 9.11385 17.8492 9.44661 17.6025C10.175 17.0627 11.0541 16.75 12 16.75C12.9459 16.75 13.825 17.0627 14.5534 17.6025C14.8862 17.8492 15.3559 17.7794 15.6025 17.4466C15.8492 17.1138 15.7794 16.6441 15.4466 16.3975C14.4742 15.6767 13.285 15.25 12 15.25C10.715 15.25 9.5258 15.6767 8.55339 16.3975C8.22062 16.6441 8.15082 17.1138 8.39747 17.4466Z" fill="currentColor" />
  </Svg>
);


// ---------- Outline icons (search filters etc.) ----------

export const SearchIcon = props => (
  <OutlineSvg {...props}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></OutlineSvg>
);

export const EyeIcon = props => (
  <OutlineSvg {...props}><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></OutlineSvg>
);

export const EyeOffIcon = props => (
  <OutlineSvg {...props}><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" /><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" /><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" /><path d="m2 2 20 20" /></OutlineSvg>
);

export const FiltersIcon = props => (
  <OutlineSvg {...props}><path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" /></OutlineSvg>
);

export const ListIcon = props => (
  <OutlineSvg {...props}><path d="M3 6h.01M3 12h.01M3 18h.01M8 6h13M8 12h13M8 18h13" /></OutlineSvg>
);

export const LayoutGridIcon = props => (
  <OutlineSvg {...props}>
    <rect width="7" height="7" x="3" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="14" rx="1" />
    <rect width="7" height="7" x="3" y="14" rx="1" />
  </OutlineSvg>
);

export const LayoutListIcon = props => (
  <OutlineSvg {...props}>
    <rect width="7" height="7" x="3" y="3" rx="1" />
    <rect width="7" height="7" x="3" y="14" rx="1" />
    <path d="M14 4h7M14 9h7M14 15h7M14 20h7" />
  </OutlineSvg>
);

export const SortIcon = props => (
  <OutlineSvg {...props}><path d="m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16" /></OutlineSvg>
);

export const TypeIcon = props => (
  <OutlineSvg {...props}>
    <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
    <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65M22 12.65l-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
  </OutlineSvg>
);

export const FormatIcon = props => (
  <OutlineSvg {...props}><rect x="2" y="7" width="20" height="15" rx="2" /><path d="m17 2-5 5-5-5" /></OutlineSvg>
);

export const StatusIcon = props => (
  <OutlineSvg {...props}><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></OutlineSvg>
);

export const SeasonIcon = props => (
  <OutlineSvg {...props}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </OutlineSvg>
);

export const GroupIcon = props => (
  <OutlineSvg {...props}>
    <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
    <path d="m2 12 9.17 4.16a2 2 0 0 0 1.66 0L22 12" />
    <path d="m2 17 9.17 4.16a2 2 0 0 0 1.66 0L22 17" />
  </OutlineSvg>
);

export const YearIcon = props => (
  <OutlineSvg {...props}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /></OutlineSvg>
);

export const SourceIcon = props => (
  <OutlineSvg {...props}>
    <path d="M12 7v14" />
    <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
  </OutlineSvg>
);

export const CountryIcon = props => (
  <OutlineSvg {...props}><circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" /></OutlineSvg>
);

export const LanguageIcon = props => (
  <OutlineSvg {...props}><path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" /></OutlineSvg>
);

export const GenreIcon = props => (
  <OutlineSvg {...props}>
    <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
    <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
  </OutlineSvg>
);

export const TagsIcon = props => (
  <OutlineSvg {...props}>
    <path d="m15 5 6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19" />
    <path d="M9.586 5.586A2 2 0 0 0 8.172 5H3a1 1 0 0 0-1 1v5.172a2 2 0 0 0 .586 1.414L8.29 18.29a2.426 2.426 0 0 0 3.42 0l3.58-3.58a2.426 2.426 0 0 0 0-3.42z" />
    <circle cx="6.5" cy="9.5" r=".5" fill="currentColor" />
  </OutlineSvg>
);

export const TagRankIcon = props => (
  <OutlineSvg {...props}><path d="M19 5 5 19" /><circle cx="6.5" cy="6.5" r="2.5" /><circle cx="17.5" cy="17.5" r="2.5" /></OutlineSvg>
);

export const AgeIcon = props => (
  <OutlineSvg {...props}>
    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
  </OutlineSvg>
);

export const ProgressIcon = props => (
  <OutlineSvg {...props}><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" /></OutlineSvg>
);

export const LengthIcon = props => (
  <OutlineSvg {...props}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></OutlineSvg>
);

export const AvailableIcon = props => (
  <OutlineSvg {...props}><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></OutlineSvg>
);

export const UsersIcon = props => (
  <OutlineSvg {...props}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    <circle cx="9" cy="7" r="4" />
  </OutlineSvg>
);

export const OnListIcon = props => (
  <OutlineSvg {...props}><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></OutlineSvg>
);

export const LicensedIcon = props => (
  <OutlineSvg {...props}>
    <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
    <path d="m9 12 2 2 4-4" />
  </OutlineSvg>
);

export const StudioIcon = props => (
  <OutlineSvg {...props}>
    <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
    <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4" />
  </OutlineSvg>
);

export const PrivateIcon = props => (
  <OutlineSvg {...props}><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></OutlineSvg>
);

export const NotesIcon = props => (
  <OutlineSvg {...props}>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
    <path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8" />
  </OutlineSvg>
);

export const RepeatOutlineIcon = props => (
  <OutlineSvg {...props}><path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" /></OutlineSvg>
);

export const StartDateIcon = props => (
  <OutlineSvg {...props}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /></OutlineSvg>
);

export const EndDateIcon = props => (
  <OutlineSvg {...props}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M8 2v4M16 2v4M3 10h18M9 16l2 2 4-4" /></OutlineSvg>
);

export const UnfinishedIcon = props => (
  <OutlineSvg {...props}><path d="M10.1 2.182a10 10 0 0 1 3.8 0M13.9 21.818a10 10 0 0 1-3.8 0M17.609 3.721a10 10 0 0 1 2.69 2.7M2.182 13.9a10 10 0 0 1 0-3.8M20.279 17.609a10 10 0 0 1-2.7 2.69M21.818 10.1a10 10 0 0 1 0 3.8M3.721 6.391a10 10 0 0 1 2.7-2.69M6.391 20.279a10 10 0 0 1-2.69-2.7" /></OutlineSvg>
);

export const BehindIcon = props => (
  <OutlineSvg {...props}><path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" /></OutlineSvg>
);

export const MissingDateIcon = props => (
  <OutlineSvg {...props}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M8 2v4M16 2v4M3 10h18M14 14l-4 4M10 14l4 4" /></OutlineSvg>
);

export const ScoreIcon = props => (
  <OutlineSvg {...props}>
    <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
  </OutlineSvg>
);

export const CloseIcon = props => (
  <OutlineSvg {...props}><path d="M18 6 6 18M6 6l12 12" /></OutlineSvg>
);

export const PlayerSmallIcon = props => (
  <OutlineSvg {...props}><path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" /><rect x="12" y="13" width="10" height="7" rx="2" /></OutlineSvg>
);

export const PlayerMediumIcon = props => (
  <OutlineSvg {...props}><rect x="2" y="6" width="20" height="12" rx="2" /></OutlineSvg>
);

export const FullscreenIcon = props => (
  <OutlineSvg {...props}><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" /></OutlineSvg>
);

export const ArrowUpIcon = props => (
  <OutlineSvg {...props}><path d="m5 12 7-7 7 7M12 19V5" /></OutlineSvg>
);

export const ChevronLeftIcon = props => (
  <OutlineSvg {...props}><path d="m15 18-6-6 6-6" /></OutlineSvg>
);

export const ChevronRightIcon = props => (
  <OutlineSvg {...props}><path d="m9 18 6-6-6-6" /></OutlineSvg>
);

export const ChevronsLeftIcon = props => (
  <OutlineSvg {...props}><path d="m11 17-5-5 5-5M18 17l-5-5 5-5" /></OutlineSvg>
);

export const ChevronsRightIcon = props => (
  <OutlineSvg {...props}><path d="m6 17 5-5-5-5M13 17l5-5-5-5" /></OutlineSvg>
);

export const ChevronDownIcon = props => (
  <OutlineSvg {...props}><path d="m6 9 6 6 6-6" /></OutlineSvg>
);


// ---------- Navigation ----------

export const HomeIcon = props => (
  <OutlineSvg {...props}>
    <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
    <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </OutlineSvg>
);

export const TvOutlineIcon = props => (
  <OutlineSvg {...props}><path d="m17 2-5 5-5-5" /><rect width="20" height="15" x="2" y="7" rx="2" /></OutlineSvg>
);

export const BookOutlineIcon = props => (
  <OutlineSvg {...props}>
    <path d="M12 7v14" />
    <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
  </OutlineSvg>
);

export const BellIcon = props => (
  <OutlineSvg {...props}>
    <path d="M10.268 21a2 2 0 0 0 3.464 0" />
    <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
  </OutlineSvg>
);

export const ShareIcon = props => (
  <OutlineSvg {...props}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
  </OutlineSvg>
);

export const SettingsIcon = props => (
  <OutlineSvg {...props}>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </OutlineSvg>
);

export const UserIcon = props => (
  <OutlineSvg {...props}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></OutlineSvg>
);

export const UserPlusIcon = props => (
  <OutlineSvg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M19 8v6M22 11h-6" /><circle cx="9" cy="7" r="4" /></OutlineSvg>
);

export const UserCheckIcon = props => (
  <OutlineSvg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m14-10 2 2 4-4" /><circle cx="9" cy="7" r="4" /></OutlineSvg>
);

export const LogInIcon = props => (
  <OutlineSvg {...props}><path d="m10 17 5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /></OutlineSvg>
);

export const LogOutIcon = props => (
  <OutlineSvg {...props}><path d="m16 17 5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /></OutlineSvg>
);

// ---------- Relations ----------

export const ArrowLeftLineIcon = props => (
  <OutlineSvg {...props}><path d="m12 19-7-7 7-7M19 12H5" /></OutlineSvg>
);

export const ArrowRightLineIcon = props => (
  <OutlineSvg {...props}><path d="M5 12h14M12 5l7 7-7 7" /></OutlineSvg>
);

export const ArrowLeftRightIcon = props => (
  <OutlineSvg {...props}><path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" /></OutlineSvg>
);

export const CornerLeftUpIcon = props => (
  <OutlineSvg {...props}><path d="M14 9 9 4 4 9M20 20h-7a4 4 0 0 1-4-4V4" /></OutlineSvg>
);

export const GitBranchOutlineIcon = props => (
  <OutlineSvg {...props}>
    <path d="M6 3v12M18 9a9 9 0 0 1-9 9" />
    <circle cx="18" cy="6" r="3" />
    <circle cx="6" cy="18" r="3" />
  </OutlineSvg>
);

export const SplitIcon = props => (
  <OutlineSvg {...props}><path d="M16 3h5v5M8 3H3v5M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3M15 9l6-6" /></OutlineSvg>
);

export const WandIcon = props => (
  <OutlineSvg {...props}><path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M15 9h.01M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5" /></OutlineSvg>
);

export const SproutIcon = props => (
  <OutlineSvg {...props}>
    <path d="M7 20h10M10 20c5.5-2.5.8-6.4 3-10" />
    <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
    <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
  </OutlineSvg>
);

export const LayersIcon = props => (
  <OutlineSvg {...props}>
    <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
    <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
  </OutlineSvg>
);

export const PackageIcon = props => (
  <OutlineSvg {...props}>
    <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
    <path d="M12 22V12M3.29 7 12 12l8.71-5M7.5 4.27l9 5.15" />
  </OutlineSvg>
);

export const LinkOutlineIcon = props => (
  <OutlineSvg {...props}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></OutlineSvg>
);

export const GlobeIcon = props => (
  <OutlineSvg {...props}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" />
  </OutlineSvg>
);

// ---------- Media page tabs ----------

export const MusicIcon = props => (
  <OutlineSvg {...props}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></OutlineSvg>
);

export const BriefcaseIcon = props => (
  <OutlineSvg {...props}><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /><rect width="20" height="14" x="2" y="6" rx="2" /></OutlineSvg>
);

export const SparklesIcon = props => (
  <OutlineSvg {...props}>
    <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
  </OutlineSvg>
);

export const InfoOutlineIcon = props => (
  <OutlineSvg {...props}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></OutlineSvg>
);

export const HeartOutlineIcon = props => (
  <OutlineSvg {...props}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></OutlineSvg>
);

export const ChartIcon = props => (
  <OutlineSvg {...props}><path d="M3 3v16a2 2 0 0 0 2 2h16M18 17V9M13 17V5M8 17v-3" /></OutlineSvg>
);

export const GripVerticalIcon = props => (
  <OutlineSvg {...props}><circle cx="9" cy="5" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="9" cy="19" r="1" /><circle cx="15" cy="5" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="15" cy="19" r="1" /></OutlineSvg>
);

export const PinIcon = props => (
  <OutlineSvg {...props}><path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" /></OutlineSvg>
);

export const UserHeartIcon = props => (
  <OutlineSvg {...props}>
    <path d="M2 21a8 8 0 0 1 10.4-7.6" />
    <circle cx="10" cy="8" r="5" />
    <path d="M14 18.5c0-1.4 1.1-2.5 2.5-2.5.8 0 1.5.4 2 1 .5-.6 1.2-1 2-1 1.4 0 2.5 1.1 2.5 2.5 0 2-4.5 4.5-4.5 4.5S14 20.5 14 18.5" />
  </OutlineSvg>
);

export const YoutubeIcon = props => (
  <Svg viewBox="0 0 28 20" {...props}>
    <path fill="#ff0000" d="M27.4 3.1A3.5 3.5 0 0 0 24.9.6C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5c2.2.6 10.9.6 10.9.6s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5c.6-2.2.6-6.9.6-6.9s0-4.7-.6-6.9z" />
    <path fill="#ffffff" d="M11.2 14.3 18.5 10l-7.3-4.3z" />
  </Svg>
);

// ---------- Text editor ----------

export const BoldIcon = props => (
  <OutlineSvg {...props}><path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" /></OutlineSvg>
);

export const ItalicIcon = props => (
  <OutlineSvg {...props}><path d="M19 4h-9M14 20H5M15 4 9 20" /></OutlineSvg>
);

export const StrikethroughIcon = props => (
  <OutlineSvg {...props}><path d="M16 4H9a3 3 0 0 0-2.83 4M14 12a4 4 0 0 1 0 8H6M4 12h16" /></OutlineSvg>
);

export const UnderlineIcon = props => (
  <OutlineSvg {...props}><path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16" /></OutlineSvg>
);

export const CodeIcon = props => (
  <OutlineSvg {...props}><path d="m16 18 6-6-6-6M8 6l-6 6 6 6" /></OutlineSvg>
);

export const HeadingIcon = props => (
  <OutlineSvg {...props}><path d="M6 12h12M6 20V4M18 20V4" /></OutlineSvg>
);

export const QuoteIcon = props => (
  <OutlineSvg {...props}><path d="M17 6H3M21 12H8M21 18H8M3 12v6" /></OutlineSvg>
);

export const OrderedListIcon = props => (
  <OutlineSvg {...props}><path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" /></OutlineSvg>
);

export const IndentIcon = props => (
  <OutlineSvg {...props}><path d="M21 6H11M21 12H11M21 18H11M3 8l4 4-4 4" /></OutlineSvg>
);

export const OutdentIcon = props => (
  <OutlineSvg {...props}><path d="M21 6H11M21 12H11M21 18H11M7 8l-4 4 4 4" /></OutlineSvg>
);

export const AlignLeftIcon = props => (
  <OutlineSvg {...props}><path d="M21 6H3M15 12H3M17 18H3" /></OutlineSvg>
);

export const AlignRightIcon = props => (
  <OutlineSvg {...props}><path d="M21 6H3M21 12H9M21 18H7" /></OutlineSvg>
);

export const AlignJustifyIcon = props => (
  <OutlineSvg {...props}><path d="M21 6H3M21 12H3M21 18H3" /></OutlineSvg>
);

export const AlignCenterIcon = props => (
  <OutlineSvg {...props}><path d="M21 6H3M17 12H7M19 18H5" /></OutlineSvg>
);

export const ImageIcon = props => (
  <OutlineSvg {...props}><rect width="18" height="18" x="3" y="3" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></OutlineSvg>
);

export const VideoIcon = props => (
  <OutlineSvg {...props}><rect width="14" height="12" x="2" y="6" rx="2" /><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" /></OutlineSvg>
);

export const LogoIcon = props => (
  <Svg viewBox="4 4 56 56" fill="currentColor" {...props}>
    <path fill-rule="evenodd" d="M7 4H10A2 2 0 0 1 12 6V46A6 6 0 0 0 18 52H34A2 2 0 0 1 36 54V58A2 2 0 0 1 34 60H18A14 14 0 0 1 4 46V7A3 3 0 0 1 7 4Z" />
    <path fill-rule="evenodd" d="M18 4H32A4 4 0 0 1 36 8V46A4 4 0 0 1 32 50H18A4 4 0 0 1 14 46V8A4 4 0 0 1 18 4ZM23.25 12H26.75A1.25 1.25 0 0 1 28 13.25V40.75A1.25 1.25 0 0 1 26.75 42H23.25A1.25 1.25 0 0 1 22 40.75V13.25A1.25 1.25 0 0 1 23.25 12Z" />
    <path fill-rule="evenodd" d="M40 4H50A10 10 0 0 1 60 14V26A10 10 0 0 1 58 32A10 10 0 0 1 60 38V50A10 10 0 0 1 50 60H40A2 2 0 0 1 38 58V6A2 2 0 0 1 40 4ZM47.25 12H50A2 2 0 0 1 52 14V26A2 2 0 0 1 50 28H47.25A1.25 1.25 0 0 1 46 26.75V13.25A1.25 1.25 0 0 1 47.25 12ZM47.25 36H50A2 2 0 0 1 52 38V50A2 2 0 0 1 50 52H47.25A1.25 1.25 0 0 1 46 50.75V37.25A1.25 1.25 0 0 1 47.25 36Z" />
  </Svg>
);
