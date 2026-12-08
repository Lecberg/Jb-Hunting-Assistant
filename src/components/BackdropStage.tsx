/**
 * Full-viewport ambient colour stage painted with real DOM gradients so the WebGL2
 * dom-snapshot backdrop painter sees every colour wash (unlike CSS ::before).
 */
export function AmbientBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-clip bg-[#edf1fa] dark:bg-[#0b1020]"
    >
      <div
        className="absolute -top-44 -left-32 h-[36rem] w-[52rem] rounded-full opacity-75 dark:opacity-55"
        style={{
          background:
            "radial-gradient(closest-side, rgba(86, 141, 255, 0.24), rgba(86, 141, 255, 0) 72%)",
        }}
      />
      <div
        className="absolute -top-24 -right-28 h-[32rem] w-[44rem] rounded-full opacity-75 dark:opacity-55"
        style={{
          background:
            "radial-gradient(closest-side, rgba(178, 116, 255, 0.20), rgba(178, 116, 255, 0) 72%)",
        }}
      />
      <div
        className="absolute right-[6%] -bottom-32 h-[34rem] w-[46rem] rounded-full opacity-75 dark:opacity-50"
        style={{
          background:
            "radial-gradient(closest-side, rgba(56, 199, 216, 0.18), rgba(56, 199, 216, 0) 72%)",
        }}
      />
      <div
        className="absolute -bottom-32 -left-24 h-[30rem] w-[38rem] rounded-full opacity-70 dark:opacity-45"
        style={{
          background:
            "radial-gradient(closest-side, rgba(255, 143, 171, 0.16), rgba(255, 143, 171, 0) 72%)",
        }}
      />
    </div>
  );
}
