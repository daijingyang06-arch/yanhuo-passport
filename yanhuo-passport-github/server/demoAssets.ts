import type { CaptureStepKey } from '../shared/types';
import { getCaptureStep } from './catalog';

const FONT =
  'font-family="Microsoft YaHei, PingFang SC, Noto Sans SC, Helvetica, Arial, sans-serif"';

function frame(inner: string, stepKey: CaptureStepKey): string {
  const step = getCaptureStep(stepKey);
  const order = String(step?.order ?? 1).padStart(2, '0');
  const label = step?.label ?? stepKey;
  const shortLabel = step?.shortLabel ?? label;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <radialGradient id="bg" cx="74%" cy="38%" r="74%">
      <stop offset="0" stop-color="#31453a"/>
      <stop offset="0.48" stop-color="#17241d"/>
      <stop offset="1" stop-color="#0d1410"/>
    </radialGradient>
    <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f4f2e9"/>
      <stop offset="0.52" stop-color="#dbe8de"/>
      <stop offset="1" stop-color="#a8c2af"/>
    </linearGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#d4d9d3"/>
      <stop offset="0.28" stop-color="#7d8981"/>
      <stop offset="0.54" stop-color="#e4e7e1"/>
      <stop offset="0.78" stop-color="#69766d"/>
      <stop offset="1" stop-color="#bcc4bc"/>
    </linearGradient>
    <linearGradient id="orange" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff7b4d"/>
      <stop offset="1" stop-color="#ffb06a"/>
    </linearGradient>
    <pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse">
      <path d="M 44 0 L 0 0 0 44" fill="none" stroke="#ffffff" stroke-opacity="0.045"/>
    </pattern>
    <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="24" stdDeviation="24" flood-color="#000000" flood-opacity="0.45"/>
    </filter>
    <filter id="glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="12" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="1280" height="720" fill="#0d1410"/>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <rect width="1280" height="720" fill="url(#grid)"/>
  <path d="M0 620 L1280 500 L1280 720 L0 720 Z" fill="#0b110e" opacity="0.34"/>
  <path d="M0 0 L360 0 L0 340 Z" fill="#ff7b4d" opacity="0.07"/>
  <rect x="52" y="36" width="1176" height="648" rx="28" fill="none" stroke="#ffffff" stroke-opacity="0.13"/>
  <path d="M84 88 L84 68 L104 68 M1196 88 L1196 68 L1176 68 M84 632 L84 652 L104 652 M1196 632 L1196 652 L1176 652" fill="none" stroke="#ffffff" stroke-opacity="0.34" stroke-width="2"/>
  <text x="78" y="100" fill="#b7c4ba" font-size="17" letter-spacing="3.4" ${FONT}>PASSPORT EVIDENCE / 示例证据帧</text>
  <text x="74" y="286" fill="#fffdf5" font-size="${shortLabel.length > 2 ? 92 : 118}" font-weight="700" letter-spacing="-4" ${FONT}>${shortLabel}</text>
  <text x="80" y="346" fill="#d3ddd5" font-size="24" ${FONT}>${label}</text>
  <rect x="80" y="388" width="262" height="42" rx="21" fill="#ff7b4d" fill-opacity="0.14" stroke="#ff8d5e" stroke-opacity="0.6"/>
  <text x="102" y="415" fill="#ffb48d" font-size="16" letter-spacing="1.2" ${FONT}>检查步骤 ${order} / 07</text>
  <text x="80" y="540" fill="#9faea4" font-size="18" ${FONT}>示例证据帧 · 非真实商品照片</text>
  <text x="80" y="572" fill="#718177" font-size="15" letter-spacing="1.1" ${FONT}>DEMO EVIDENCE / NOT A REAL LISTING</text>
  <rect x="80" y="608" width="350" height="1" fill="#ffffff" opacity="0.16"/>
  <text x="80" y="642" fill="#8d9c92" font-size="15" ${FONT}>验货护照 · 可验证的品相与身份</text>
  <text x="1196" y="642" text-anchor="end" fill="#8d9c92" font-size="15" ${FONT}>2026 / YH PASSPORT</text>
  <circle cx="1190" cy="124" r="58" fill="none" stroke="#ff8d5e" stroke-width="2" opacity="0.72" transform="rotate(-12 1190 124)"/>
  <circle cx="1190" cy="124" r="47" fill="none" stroke="#ff8d5e" stroke-width="1" opacity="0.5" transform="rotate(-12 1190 124)"/>
  <text x="1190" y="118" text-anchor="middle" fill="#ffc09e" font-size="13" letter-spacing="2" ${FONT} transform="rotate(-12 1190 124)">SAMPLE</text>
  <text x="1190" y="142" text-anchor="middle" fill="#ffc09e" font-size="21" font-weight="700" letter-spacing="1" ${FONT} transform="rotate(-12 1190 124)">示例</text>
  ${inner}
</svg>`;
}

function frontArt(): string {
  return `<g transform="translate(752 92)" filter="url(#shadow)">
    <rect width="286" height="548" rx="48" fill="url(#metal)"/>
    <rect x="9" y="9" width="268" height="530" rx="40" fill="#0b0e0c"/>
    <rect x="18" y="18" width="250" height="512" rx="33" fill="url(#screen)"/>
    <rect x="82" y="38" width="124" height="30" rx="15" fill="#101713"/>
    <text x="144" y="58" text-anchor="middle" fill="#f5f3e9" font-size="14" ${FONT}>09:41</text>
    <text x="142" y="132" text-anchor="middle" fill="#213128" font-size="54" font-weight="700" letter-spacing="-2" ${FONT}>09:41</text>
    <text x="142" y="164" text-anchor="middle" fill="#526258" font-size="17" ${FONT}>9月 20日 星期日</text>
    <g opacity="0.65">
      <rect x="42" y="216" width="66" height="66" rx="17" fill="#24382d"/><rect x="114" y="216" width="66" height="66" rx="17" fill="#5e7a68"/>
      <rect x="186" y="216" width="66" height="66" rx="17" fill="#d6a55a"/><rect x="42" y="292" width="66" height="66" rx="17" fill="#86a6b8"/>
      <rect x="114" y="292" width="66" height="66" rx="17" fill="#df7b61"/><rect x="186" y="292" width="66" height="66" rx="17" fill="#3e5a70"/>
    </g>
    <rect x="38" y="456" width="214" height="52" rx="26" fill="#ffffff" opacity="0.52"/>
    <path d="M190 500 L242 532" stroke="#ff7b4d" stroke-width="4" stroke-linecap="round" opacity="0.95"/>
    <circle cx="216" cy="516" r="28" fill="none" stroke="#ff7b4d" stroke-width="2" stroke-dasharray="4 6"/>
    <text x="52" y="488" fill="#2f4438" font-size="17" ${FONT}>屏幕检查 · 侧光</text>
    <path d="M30 188 L258 70" stroke="#ffffff" stroke-width="20" opacity="0.14"/>
  </g>
  <g filter="url(#glow)">
    <path d="M1038 570 L1120 543" stroke="#ff8d5e" stroke-width="3" stroke-linecap="round"/>
    <text x="1018" y="596" fill="#ffc09e" font-size="16" ${FONT}>细划痕在侧光下可见</text>
  </g>`;
}

function backArt(): string {
  return `<g transform="translate(762 88) rotate(4 143 274)" filter="url(#shadow)">
    <rect width="286" height="548" rx="48" fill="url(#metal)"/>
    <rect x="18" y="18" width="250" height="512" rx="34" fill="#6d7a70"/>
    <rect x="18" y="18" width="250" height="512" rx="34" fill="url(#screen)" opacity="0.12"/>
    <rect x="44" y="46" width="132" height="132" rx="31" fill="#26332b" stroke="#9aa69d" stroke-width="2"/>
    <circle cx="82" cy="84" r="25" fill="#0a0f0c"/><circle cx="82" cy="84" r="17" fill="#24384b"/><circle cx="74" cy="76" r="5" fill="#7aa0bd" opacity="0.55"/>
    <circle cx="138" cy="84" r="25" fill="#0a0f0c"/><circle cx="138" cy="84" r="17" fill="#2b3d4c"/><circle cx="130" cy="76" r="5" fill="#8fb2c7" opacity="0.45"/>
    <circle cx="82" cy="140" r="25" fill="#0a0f0c"/><circle cx="82" cy="140" r="17" fill="#33434d"/><circle cx="74" cy="132" r="5" fill="#9cb9c8" opacity="0.45"/>
    <circle cx="138" cy="140" r="20" fill="#0a0f0c"/><circle cx="138" cy="140" r="12" fill="#f0e8cf" opacity="0.8"/>
    <path d="M242 70 C216 154 240 260 214 366" stroke="#ffffff" stroke-width="28" opacity="0.12" fill="none"/>
    <circle cx="68" cy="480" r="34" fill="none" stroke="#ff8d5e" stroke-width="2" stroke-dasharray="4 6"/>
    <text x="96" y="500" fill="#ffc09e" font-size="15" ${FONT}>后盖边缘磕碰</text>
  </g>
  <text x="1008" y="600" fill="#ffc09e" font-size="16" ${FONT}>镜头模组停留 2 秒</text>`;
}

function sideArt(side: 'left' | 'right'): string {
  const buttonX = side === 'left' ? 30 : 68;
  return `<g transform="translate(800 84) rotate(${side === 'left' ? -8 : 8} 190 276)" filter="url(#shadow)">
    <rect width="84" height="552" rx="32" fill="url(#metal)"/>
    <rect x="10" y="10" width="64" height="532" rx="25" fill="#1a231d"/>
    <rect x="${buttonX}" y="120" width="18" height="56" rx="9" fill="#9aa69d"/>
    <rect x="${buttonX}" y="200" width="18" height="84" rx="9" fill="#d9ded8"/>
    <rect x="${buttonX}" y="300" width="18" height="84" rx="9" fill="#d9ded8"/>
    <rect x="74" y="402" width="2" height="78" fill="#ff8d5e" opacity="0.8"/>
    <rect x="10" y="40" width="64" height="5" fill="#ffffff" opacity="0.18"/>
    <text x="178" y="172" fill="#dbe5de" font-size="18" ${FONT}>${side === 'left' ? '音量键 / 静音键' : '电源键 / SIM 卡槽'}</text>
    <text x="178" y="204" fill="#94a49a" font-size="15" ${FONT}>${side === 'left' ? '缓慢转动，记录四角' : '卡槽开口处容易掉漆'}</text>
    <circle cx="236" cy="410" r="32" fill="none" stroke="#ff8d5e" stroke-width="2" stroke-dasharray="4 6"/>
    <path d="M214 438 L188 474" stroke="#ff8d5e" stroke-width="2"/>
  </g>`;
}

function bottomArt(): string {
  return `<g transform="translate(660 326) rotate(-3 280 105)" filter="url(#shadow)">
    <rect width="566" height="204" rx="55" fill="url(#metal)"/>
    <rect x="14" y="14" width="538" height="176" rx="43" fill="#243128"/>
    <rect x="244" y="72" width="86" height="50" rx="25" fill="#090d0b" stroke="#808c83" stroke-width="4"/>
    <rect x="260" y="86" width="54" height="22" rx="11" fill="#405047"/>
    <g fill="#0b110e">
      <circle cx="96" cy="96" r="7"/><circle cx="120" cy="96" r="7"/><circle cx="144" cy="96" r="7"/><circle cx="168" cy="96" r="7"/><circle cx="192" cy="96" r="7"/>
      <circle cx="382" cy="96" r="7"/><circle cx="406" cy="96" r="7"/><circle cx="430" cy="96" r="7"/><circle cx="454" cy="96" r="7"/><circle cx="478" cy="96" r="7"/>
    </g>
    <circle cx="430" cy="122" r="20" fill="none" stroke="#ff8d5e" stroke-width="2" stroke-dasharray="4 5"/>
    <text x="20" y="244" fill="#dce5de" font-size="18" ${FONT}>充电口、扬声器与底部螺丝</text>
    <text x="20" y="276" fill="#8f9f94" font-size="15" ${FONT}>保持稳定，避免强光直射接口</text>
  </g>`;
}

function serialArt(): string {
  return `<g transform="translate(752 92)" filter="url(#shadow)">
    <rect width="286" height="548" rx="48" fill="url(#metal)"/>
    <rect x="9" y="9" width="268" height="530" rx="40" fill="#0b0e0c"/>
    <rect x="18" y="18" width="250" height="512" rx="33" fill="url(#screen)"/>
    <rect x="82" y="38" width="124" height="30" rx="15" fill="#101713"/>
    <text x="144" y="58" text-anchor="middle" fill="#f5f3e9" font-size="14" ${FONT}>09:41</text>
    <text x="44" y="112" fill="#213128" font-size="22" font-weight="700" ${FONT}>关于本机</text>
    <path d="M44 130 L242 130" stroke="#63776a" stroke-width="1" opacity="0.35"/>
    <g fill="#2e4437" opacity="0.85">
      <text x="44" y="168" font-size="13" ${FONT}>名称</text><text x="240" y="168" text-anchor="end" font-size="13" ${FONT}>iPhone</text>
      <text x="44" y="204" font-size="13" ${FONT}>型号名称</text><text x="240" y="204" text-anchor="end" font-size="13" ${FONT}>iPhone</text>
      <text x="44" y="240" font-size="13" ${FONT}>序列号</text><text x="240" y="240" text-anchor="end" font-size="13" font-weight="700" ${FONT}>F2LX••••</text>
      <text x="44" y="276" font-size="13" ${FONT}>IMEI</text><text x="240" y="276" text-anchor="end" font-size="13" font-weight="700" ${FONT}>35••••••</text>
    </g>
    <rect x="32" y="222" width="222" height="68" rx="16" fill="#ff7b4d" opacity="0.12" stroke="#ff7b4d" stroke-width="1.5"/>
    <path d="M40 252 C104 244 176 260 248 248" stroke="#ffffff" stroke-width="20" opacity="0.22"/>
    <text x="144" y="510" text-anchor="middle" fill="#41574a" font-size="13" ${FONT}>请确保字符清晰可读</text>
  </g>
  <text x="1026" y="596" fill="#ffc09e" font-size="16" ${FONT}>序列号 / IMEI 必须可读</text>`;
}

function accessoriesArt(): string {
  return `<g transform="translate(690 118)" filter="url(#shadow)">
    <g transform="rotate(-6 120 240)">
      <rect width="232" height="286" rx="20" fill="#e7e1d1"/>
      <rect x="18" y="18" width="196" height="250" rx="15" fill="none" stroke="#b7ac94" stroke-width="2"/>
      <text x="116" y="90" text-anchor="middle" fill="#26352b" font-size="24" font-weight="700" ${FONT}>iPhone</text>
      <rect x="80" y="142" width="72" height="96" rx="15" fill="#c6d1c6" stroke="#98a699" stroke-width="2"/>
      <circle cx="106" cy="168" r="9" fill="#5b6d60"/><circle cx="128" cy="168" r="9" fill="#5b6d60"/>
    </g>
    <g transform="translate(262 88)">
      <path d="M0 150 C78 20 166 286 250 120" fill="none" stroke="#e6e1d3" stroke-width="15" stroke-linecap="round"/>
      <rect x="228" y="84" width="58" height="78" rx="12" fill="#e6e1d3"/>
      <rect x="242" y="98" width="30" height="10" rx="5" fill="#8d998f"/>
    </g>
    <g transform="translate(290 244)">
      <rect width="152" height="152" rx="28" fill="#e9e3d4"/>
      <circle cx="76" cy="76" r="42" fill="none" stroke="#879589" stroke-width="4"/>
      <rect x="56" y="72" width="40" height="18" rx="6" fill="#879589"/>
    </g>
    <g transform="translate(470 70) rotate(8)">
      <rect width="30" height="148" rx="15" fill="#d7dfd6"/>
      <circle cx="15" cy="24" r="10" fill="#aab7aa"/>
      <circle cx="15" cy="124" r="10" fill="#aab7aa"/>
    </g>
    <g transform="translate(440 360)">
      <rect width="176" height="78" rx="28" fill="#a8c0ae" opacity="0.9"/>
      <rect x="20" y="18" width="44" height="42" rx="12" fill="#3a4f41" opacity="0.45"/>
    </g>
    <text x="0" y="486" fill="#dce5de" font-size="18" ${FONT}>包装盒、充电线、充电头、卡针、手机壳</text>
    <text x="0" y="516" fill="#8f9f94" font-size="15" ${FONT}>逐件入镜，并在清单中确认是否随附</text>
  </g>`;
}

function stepArt(stepKey: CaptureStepKey): string {
  switch (stepKey) {
    case 'front':
      return frontArt();
    case 'back':
      return backArt();
    case 'left':
      return sideArt('left');
    case 'right':
      return sideArt('right');
    case 'bottom':
      return bottomArt();
    case 'serial':
      return serialArt();
    case 'accessories':
      return accessoriesArt();
    default:
      return '';
  }
}

export function demoAssetSvg(stepKey: CaptureStepKey): string {
  return frame(stepArt(stepKey), stepKey);
}
