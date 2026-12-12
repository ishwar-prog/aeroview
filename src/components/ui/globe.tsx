import React, { memo } from "react";

const EARTH_TEXTURE_URL =
  "https://cdn.21st.dev/assets/mirror/f2/f2fe23d0c6a8406962e4c5ef969e13dc9de3faf37d3e7258a1067173325b254f.jpg";

const Globe: React.FC = () => {
  return (
    <>
      <style>
        {`
          @keyframes earthSpin {
            0% { transform: translate3d(-500px, 0, 0); }
            100% { transform: translate3d(0, 0, 0); }
          }
        `}
      </style>
      <div className="flex h-screen items-center justify-center">
        <div className="relative h-[250px] w-[250px] overflow-hidden rounded-full shadow-[0_0_20px_rgba(255,255,255,0.2)]">
          {/* GPU-composited seamless texture strip with an eager LCP <img> */}
          <div
            className="flex h-[250px] w-[1000px] will-change-transform"
            style={{ animation: "earthSpin 36s linear infinite" }}
          >
            <img
              src={EARTH_TEXTURE_URL}
              alt="Earth globe"
              width={500}
              height={250}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-[250px] w-[500px] max-w-none shrink-0 object-cover select-none"
              draggable={false}
            />
            <img
              src={EARTH_TEXTURE_URL}
              alt=""
              aria-hidden="true"
              width={500}
              height={250}
              loading="eager"
              decoding="async"
              className="h-[250px] w-[500px] max-w-none shrink-0 object-cover select-none"
              draggable={false}
            />
          </div>
          {/* Spherical lighting & rim shading */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full shadow-[-5px_0_8px_#c3f4ff_inset,15px_2px_25px_#000_inset,-24px_-2px_34px_#c3f4ff99_inset,250px_0_44px_#00000066_inset,150px_0_38px_#000000aa_inset]"
          />
        </div>
      </div>
    </>
  );
};

const MemoGlobe = memo(Globe);
export { MemoGlobe as Globe };
export default MemoGlobe;
