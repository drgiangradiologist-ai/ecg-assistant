// Demo mode (NEXT_PUBLIC_DEMO=1): everything runs in the browser, no backend.
// Used for the static try-out build. Analysis results are the mock fixture.
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

/** Public assets are referenced relatively in the static demo so it works under any base path. */
export const asset = (src: string) => (DEMO && src.startsWith("/") ? `.${src}` : src);
