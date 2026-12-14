/**
 * KaryaLink v4 — 12 Animated Category & Asset-Type SVG Scenes (MIT Open Source)
 * Pure vector SVG + lightweight CSS keyframe animations (zero external images).
 */

export function renderAnimatedAssetArt(type) {
  switch (type) {
    case 'game':
      return `
        <div class="anim-stage anim-bg-game" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle class="anim-orbit-slow" cx="44" cy="34" r="14" fill="rgba(255,255,255,0.08)"/>
            <circle class="anim-orbit-rev" cx="202" cy="116" r="20" fill="rgba(232,155,60,0.14)"/>
            <g class="anim-gamepad-float">
              <rect x="52" y="42" width="136" height="68" rx="30" fill="#FAF6EE" stroke="#1A1715" stroke-width="3"/>
              <g class="anim-dpad-tilt">
                <rect x="74" y="69" width="28" height="10" rx="3" fill="#1A1715"/>
                <rect x="83" y="60" width="10" height="28" rx="3" fill="#1A1715"/>
              </g>
              <circle class="anim-btn-pulse-1" cx="152" cy="66" r="6" fill="#C4532E"/>
              <circle class="anim-btn-pulse-2" cx="166" cy="77" r="6" fill="#236B48"/>
              <circle cx="138" cy="77" r="5" fill="#E5A246"/>
              <circle cx="152" cy="88" r="5" fill="#1A1715"/>
              <rect x="108" y="84" width="10" height="4" rx="2" fill="#8A8178"/>
              <rect x="122" y="84" width="10" height="4" rx="2" fill="#8A8178"/>
            </g>
          </svg>
        </div>`;

    case 'apk':
      return `
        <div class="anim-stage anim-bg-apk" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="84" y="20" width="72" height="110" rx="14" fill="#FAF8F5" stroke="#14221A" stroke-width="3"/>
            <rect x="92" y="34" width="56" height="78" rx="6" fill="#E4F0E8"/>
            <circle cx="120" cy="121" r="4" fill="#1E6B45"/>
            <g class="anim-bounce-y">
              <path d="M120 48V82" stroke="#1E6B45" stroke-width="4" stroke-linecap="round"/>
              <path d="M108 71L120 84L132 71" stroke="#1E6B45" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
            </g>
            <rect x="104" y="94" width="32" height="5" rx="2.5" fill="#14221A"/>
            <circle class="anim-btn-pulse-1" cx="174" cy="42" r="8" fill="#34A874"/>
            <circle class="anim-btn-pulse-2" cx="64" cy="108" r="6" fill="#FAF8F5" opacity="0.5"/>
          </svg>
        </div>`;

    case 'app':
      return `
        <div class="anim-stage anim-bg-app" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="52" y="28" width="136" height="94" rx="14" fill="#FAF8F5" stroke="#1A1715" stroke-width="3"/>
            <rect x="66" y="42" width="56" height="28" rx="6" fill="#1A1715"/>
            <path class="anim-wave-shift" d="M72 56Q82 44 92 56T112 56" stroke="#E5A246" stroke-width="2.5" stroke-linecap="round"/>
            <g class="anim-spin-slow" style="transform-origin:152px 56px">
              <circle cx="152" cy="56" r="13" fill="#C4532E"/>
              <line x1="152" y1="45" x2="152" y2="54" stroke="#FAF8F5" stroke-width="3" stroke-linecap="round"/>
            </g>
            <rect class="anim-btn-pulse-1" x="66" y="82" width="22" height="24" rx="5" fill="#C4532E"/>
            <rect class="anim-btn-pulse-2" x="94" y="82" width="22" height="24" rx="5" fill="#236B48"/>
            <rect class="anim-btn-pulse-1" x="122" y="82" width="22" height="24" rx="5" fill="#E5A246"/>
            <rect x="150" y="82" width="22" height="24" rx="5" fill="#1A1715"/>
          </svg>
        </div>`;

    case 'canva':
      return `
        <div class="anim-stage anim-bg-canva" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="56" y="24" width="128" height="102" rx="12" fill="#FFFFFF" stroke="#1A1715" stroke-width="2.5"/>
            <rect class="anim-slide-x" x="68" y="36" width="52" height="44" rx="8" fill="#C4532E"/>
            <rect class="anim-slide-x-rev" x="126" y="36" width="46" height="20" rx="5" fill="#E5A246"/>
            <rect x="126" y="62" width="46" height="18" rx="5" fill="#236B48"/>
            <rect x="68" y="88" width="104" height="8" rx="4" fill="#1A1715" opacity="0.16"/>
            <rect x="68" y="102" width="76" height="8" rx="4" fill="#1A1715" opacity="0.12"/>
            <circle class="anim-float-y" cx="184" cy="36" r="12" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="3"/>
          </svg>
        </div>`;

    case 'sheet':
      return `
        <div class="anim-stage anim-bg-sheet" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="48" y="24" width="144" height="102" rx="12" fill="#FFFFFF" stroke="#14221A" stroke-width="2.5"/>
            <rect x="48" y="24" width="144" height="24" rx="10" fill="#1E6B45"/>
            <line x1="96" y1="48" x2="96" y2="126" stroke="#DCE5D9" stroke-width="2"/>
            <line x1="144" y1="48" x2="144" y2="126" stroke="#DCE5D9" stroke-width="2"/>
            <line x1="48" y1="74" x2="192" y2="74" stroke="#DCE5D9" stroke-width="2"/>
            <line x1="48" y1="100" x2="192" y2="100" stroke="#DCE5D9" stroke-width="2"/>
            <rect class="anim-bar-1" x="108" y="84" width="14" height="32" rx="3" fill="#1E6B45"/>
            <rect class="anim-bar-2" x="128" y="66" width="14" height="50" rx="3" fill="#C4532E"/>
            <rect class="anim-bar-3" x="156" y="74" width="14" height="42" rx="3" fill="#E5A246"/>
          </svg>
        </div>`;

    case 'pptx':
      return `
        <div class="anim-stage anim-bg-pptx" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="52" y="24" width="136" height="86" rx="10" fill="#FFFFFF" stroke="#1A1715" stroke-width="2.5"/>
            <line x1="120" y1="110" x2="120" y2="128" stroke="#FAF8F5" stroke-width="4" stroke-linecap="round"/>
            <line x1="96" y1="128" x2="144" y2="128" stroke="#FAF8F5" stroke-width="4" stroke-linecap="round"/>
            <g class="anim-slide-x">
              <rect x="66" y="38" width="46" height="56" rx="6" fill="#C4532E"/>
              <rect x="122" y="42" width="52" height="8" rx="4" fill="#1A1715"/>
              <rect x="122" y="58" width="44" height="6" rx="3" fill="#8A8178"/>
              <rect x="122" y="72" width="36" height="6" rx="3" fill="#8A8178"/>
            </g>
          </svg>
        </div>`;

    case 'prompt':
      return `
        <div class="anim-stage anim-bg-prompt" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="44" y="24" width="152" height="102" rx="12" fill="#1A1918" stroke="#E5A246" stroke-width="2.5"/>
            <circle cx="60" cy="38" r="3.5" fill="#C4532E"/>
            <circle cx="72" cy="38" r="3.5" fill="#E5A246"/>
            <circle cx="84" cy="38" r="3.5" fill="#34A874"/>
            <path d="M60 66L68 72L60 78" stroke="#E5A246" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            <rect class="anim-type-1" x="78" y="68" width="84" height="7" rx="3.5" fill="#FAF8F5"/>
            <rect class="anim-type-2" x="60" y="88" width="102" height="6" rx="3" fill="#A8A297"/>
            <rect x="60" y="102" width="64" height="6" rx="3" fill="#A8A297" opacity="0.65"/>
            <rect class="anim-cursor-blink" x="166" y="66" width="6" height="12" rx="1.5" fill="#E5A246"/>
          </svg>
        </div>`;

    case 'svg':
      return `
        <div class="anim-stage anim-bg-svg" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path class="anim-draw-path" d="M56 106C76 38 164 38 184 106" stroke="#C4532E" stroke-width="3.5" stroke-linecap="round"/>
            <line x1="76" y1="48" x2="164" y2="48" stroke="#1A1715" stroke-width="1.5" stroke-dasharray="4 4"/>
            <circle cx="76" cy="48" r="5" fill="#FFFFFF" stroke="#1A1715" stroke-width="2.5"/>
            <circle cx="164" cy="48" r="5" fill="#FFFFFF" stroke="#1A1715" stroke-width="2.5"/>
            <rect x="51" y="101" width="10" height="10" rx="2" fill="#1A1715"/>
            <rect x="179" y="101" width="10" height="10" rx="2" fill="#1A1715"/>
            <g class="anim-pen-float">
              <path d="M120 42L134 78L120 71L106 78L120 42Z" fill="#1A1715"/>
              <circle cx="120" cy="60" r="3" fill="#FAF8F5"/>
            </g>
          </svg>
        </div>`;

    case 'pdf':
      return `
        <div class="anim-stage anim-bg-pdf" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M74 22H144L168 46V128H74V22Z" fill="#FFFFFF" stroke="#1A1715" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M144 22V46H168" fill="#F2EDE6" stroke="#1A1715" stroke-width="2.5" stroke-linejoin="round"/>
            <rect x="88" y="56" width="64" height="8" rx="4" fill="#C4532E"/>
            <rect x="88" y="74" width="56" height="6" rx="3" fill="#1A1715" opacity="0.22"/>
            <rect x="88" y="88" width="64" height="6" rx="3" fill="#1A1715" opacity="0.22"/>
            <rect x="88" y="102" width="44" height="6" rx="3" fill="#1A1715" opacity="0.22"/>
            <rect class="anim-scan-line" x="76" y="42" width="90" height="4" rx="2" fill="#C4532E" opacity="0.72"/>
          </svg>
        </div>`;

    case 'audio':
      return `
        <div class="anim-stage anim-bg-audio" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <g transform="translate(56, 30)">
              <rect class="anim-eq-1" x="0" y="34" width="12" height="52" rx="6" fill="#FAF8F5"/>
              <rect class="anim-eq-2" x="22" y="16" width="12" height="70" rx="6" fill="#E5A246"/>
              <rect class="anim-eq-3" x="44" y="6" width="12" height="80" rx="6" fill="#C4532E"/>
              <rect class="anim-eq-2" x="66" y="22" width="12" height="64" rx="6" fill="#FAF8F5"/>
              <rect class="anim-eq-1" x="88" y="12" width="12" height="74" rx="6" fill="#34A874"/>
              <rect class="anim-eq-3" x="110" y="30" width="12" height="56" rx="6" fill="#E5A246"/>
            </g>
          </svg>
        </div>`;

    case 'web':
      return `
        <div class="anim-stage anim-bg-web" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="46" y="24" width="148" height="102" rx="12" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.5"/>
            <rect x="46" y="24" width="148" height="22" rx="10" fill="#EDF2F7"/>
            <circle cx="60" cy="35" r="3" fill="#C4532E"/>
            <circle cx="71" cy="35" r="3" fill="#E5A246"/>
            <circle cx="82" cy="35" r="3" fill="#236B48"/>
            <g class="anim-float-y">
              <path d="M98 72L82 86L98 100" stroke="#1D4ED8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M142 72L158 86L142 100" stroke="#1D4ED8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
              <line x1="126" y1="68" x2="114" y2="104" stroke="#C4532E" stroke-width="4" stroke-linecap="round"/>
            </g>
          </svg>
        </div>`;

    default: // 'zip'
      return `
        <div class="anim-stage anim-bg-zip" aria-hidden="true">
          <svg class="anim-svg" viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg">
            <g class="anim-float-y">
              <path d="M54 44C54 37.4 59.4 32 66 32H102L114 44H174C180.6 44 186 49.4 186 56V110C186 116.6 180.6 122 174 122H66C59.4 122 54 116.6 54 110V44Z" fill="#FAF8F5" stroke="#1A1715" stroke-width="2.8"/>
              <rect x="114" y="46" width="12" height="74" fill="#EFE8DD"/>
              <rect class="anim-btn-pulse-1" x="116" y="54" width="8" height="6" rx="1.5" fill="#1A1715"/>
              <rect class="anim-btn-pulse-2" x="116" y="66" width="8" height="6" rx="1.5" fill="#C4532E"/>
              <rect class="anim-btn-pulse-1" x="116" y="78" width="8" height="6" rx="1.5" fill="#1A1715"/>
              <rect x="113" y="92" width="14" height="16" rx="4" fill="#C4532E"/>
              <circle cx="120" cy="100" r="2.5" fill="#FAF8F5"/>
            </g>
          </svg>
        </div>`;
  }
}
