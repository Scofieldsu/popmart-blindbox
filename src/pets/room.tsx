/** 家的背景：条纹墙纸、窗户、木地板、地毯。和宠物同一套描边颜色 */
export function RoomBackdrop() {
  return (
    <svg class="mzp-room" viewBox="0 0 390 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id="mzp-paper" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#FDF1E4" />
          <rect width="11" height="22" fill="#FBE9D8" />
        </pattern>
        <pattern id="mzp-wood" width="78" height="18" patternUnits="userSpaceOnUse">
          <rect width="78" height="18" fill="#E7C49C" />
          <path d="M0 17.5 H78" stroke="#D4AB7E" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="390" height="400" fill="url(#mzp-paper)" />
      <rect y="388" width="390" height="12" fill="#C99A6C" />
      <rect y="400" width="390" height="240" fill="url(#mzp-wood)" />
      <rect x="248" y="64" width="108" height="92" rx="8" fill="#BFE3F5" stroke="#fff" stroke-width="8" />
      <path d="M302 64 V156 M248 110 H356" stroke="#fff" stroke-width="6" />
      <circle cx="274" cy="90" r="11" fill="#FFF6D8" />
      <ellipse cx="195" cy="548" rx="156" ry="34" fill="#F6CFD4" opacity="0.82" />
      <ellipse cx="195" cy="548" rx="140" ry="26" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="8 7" opacity="0.8" />
    </svg>
  );
}
