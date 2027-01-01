export const DEMO_PATH = "/demo";
export const DEMO_HEADER = "x-divider-demo";
export const isDemoPath = (pathname: string) => pathname === DEMO_PATH || pathname.startsWith(`${DEMO_PATH}/`);
export const isDemoLocation = () => typeof location !== "undefined" && isDemoPath(location.pathname);
