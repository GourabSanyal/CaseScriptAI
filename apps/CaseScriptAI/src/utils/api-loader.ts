export type LoaderSurface = 'api' | 'chat';

/** API waits may show a loader. Companion Chat stays loader-free. */
export const shouldShowApiLoader = (busy: boolean, surface: LoaderSurface): boolean =>
  surface === 'api' && busy;
