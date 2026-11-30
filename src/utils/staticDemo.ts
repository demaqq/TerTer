/** True in the self-contained artifact preview build: no server, no Firebase, API runs in the browser. */
export const IS_STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === 'true';
