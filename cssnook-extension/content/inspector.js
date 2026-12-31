(() => {
  // Idempotent toggle: if CSSNook is already active on this page, cleanly unmount it.
  if (window.__CSSNOOK_INSTANCE__) {
    window.__CSSNOOK_INSTANCE__.destroy();
    window.__CSSNOOK_INSTANCE__ = null;
    return;
  }

  const CHECKOUT_URL = 'https://checkout.dodopayments.com/buy/pdt_0NvIGRhLfvIFroRfjTD9g?quantity=1';

  // =========================================================================
  // 1. UTILITIES: COLOR, CLEAN CSS, TAILWIND CONVERTER
  // =========================================================================
  function rgbToHex(str) {
    if (!str || str === 'transparent' || str === 'rgba(0, 0, 0, 0)') return null;
    const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return str.startsWith('#') ? str.toUpperCase() : null;
    const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
    if (a === 0) return null;
    const r = Number(m[1]).toString(16).padStart(2, '0');
    const g = Number(m[2]).toString(16).padStart(2, '0');
    const b = Number(m[3]).toString(16).padStart(2, '0');
    if (a < 1) {
      const alpha = Math.round(a * 255).toString(16).padStart(2, '0');
      return `#${r}${g}${b}${alpha}`.toUpperCase();
    }
    return `#${r}${g}${b}`.toUpperCase();
  }

  function getSelectorLabel(el) {
    if (!el || el.nodeType !== 1) return '';
    let label = el.tagName.toLowerCase();
    if (el.id) label += `#${el.id}`;
    const cls = typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2)
      : [];
    if (cls.length) label += '.' + cls.join('.');
    return label;
  }

  const INSPECT_PROPS = [
    'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index',
    'flex-direction', 'justify-content', 'align-items', 'gap', 'grid-template-columns',
    'width', 'height', 'max-width', 'padding', 'margin',
    'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align',
    'color', 'background-color', 'background-image',
    'border', 'border-radius', 'box-shadow', 'opacity', 'cursor'
  ];

  const DEFAULT_SKIP = {
    'position': ['static'],
    'top': ['auto'], 'right': ['auto'], 'bottom': ['auto'], 'left': ['auto'],
    'z-index': ['auto'],
    'flex-direction': ['row'],
    'justify-content': ['normal'],
    'align-items': ['normal'],
    'gap': ['normal', '0px'],
    'grid-template-columns': ['none'],
    'max-width': ['none'],
    'padding': ['0px'],
    'margin': ['0px'],
    'letter-spacing': ['normal'],
    'text-align': ['start'],
    'background-color': ['rgba(0, 0, 0, 0)', 'transparent'],
    'background-image': ['none'],
    'border-radius': ['0px'],
    'box-shadow': ['none'],
    'opacity': ['1'],
    'cursor': ['auto']
  };

  function extractCleanCSS(el) {
    const cs = window.getComputedStyle(el);
    const rules = [];
    const display = cs.getPropertyValue('display');

    for (const prop of INSPECT_PROPS) {
      let val = cs.getPropertyValue(prop).trim();
      if (!val) continue;

      if ((prop === 'flex-direction' || prop === 'justify-content' || prop === 'align-items' || prop === 'gap') && !display.includes('flex') && !display.includes('grid')) {
        continue;
      }
      if (prop === 'grid-template-columns' && !display.includes('grid')) continue;
      if (prop === 'border' && (val.startsWith('0px') || val.includes(' none '))) continue;
      if (DEFAULT_SKIP[prop] && DEFAULT_SKIP[prop].includes(val)) continue;

      if (prop === 'color' || prop === 'background-color') {
        const hex = rgbToHex(val);
        if (hex) val = hex;
      }
      if (prop === 'font-family') {
        val = val.split(',').slice(0, 2).map((s) => s.trim()).join(', ');
      }
      if (prop === 'width' || prop === 'height') {
        const num = parseFloat(val);
        if (!Number.isNaN(num)) val = `${Math.round(num)}px`;
      }
      rules.push({ prop, val });
    }
    return rules;
  }

  function formatCSSBlock(el, rules) {
    const sel = getSelectorLabel(el) || '.element';
    const body = rules.map((r) => `  ${r.prop}: ${r.val};`).join('\n');
    return `${sel} {\n${body}\n}`;
  }

  // Tailwind spacing scale helper (px -> tailwind scale)
  const TW_SPACE = {
    0: '0', 1: 'px', 2: '0.5', 4: '1', 6: '1.5', 8: '2', 10: '2.5', 12: '3',
    14: '3.5', 16: '4', 20: '5', 24: '6', 28: '7', 32: '8', 36: '9', 40: '10',
    44: '11', 48: '12', 56: '14', 64: '16', 80: '20', 96: '24'
  };

  function pxToTwSpace(pxStr) {
    const n = Math.round(parseFloat(pxStr));
    if (Number.isNaN(n) || n === 0) return null;
    if (TW_SPACE[n] !== undefined) return TW_SPACE[n];
    return `[${n}px]`;
  }

  function convertToTailwind(el) {
    const cs = window.getComputedStyle(el);
    const classes = [];

    const displayMap = {
      flex: 'flex', 'inline-flex': 'inline-flex', grid: 'grid',
      'inline-grid': 'inline-grid', block: 'block', 'inline-block': 'inline-block',
      inline: 'inline', none: 'hidden'
    };
    if (displayMap[cs.display]) classes.push(displayMap[cs.display]);

    if (cs.position && cs.position !== 'static') classes.push(cs.position);

    if (cs.display.includes('flex')) {
      if (cs.flexDirection === 'column') classes.push('flex-col');
      const jcMap = {
        center: 'justify-center', 'space-between': 'justify-between',
        'space-around': 'justify-around', 'flex-end': 'justify-end', 'flex-start': 'justify-start'
      };
      if (jcMap[cs.justifyContent]) classes.push(jcMap[cs.justifyContent]);
      const aiMap = {
        center: 'items-center', 'flex-end': 'items-end', 'flex-start': 'items-start', stretch: 'items-stretch'
      };
      if (aiMap[cs.alignItems]) classes.push(aiMap[cs.alignItems]);
    }

    if (cs.gap && cs.gap !== 'normal' && cs.gap !== '0px') {
      const g = pxToTwSpace(cs.gap);
      if (g) classes.push(`gap-${g}`);
    }

    // Padding
    const pt = pxToTwSpace(cs.paddingTop);
    const pr = pxToTwSpace(cs.paddingRight);
    const pb = pxToTwSpace(cs.paddingBottom);
    const pl = pxToTwSpace(cs.paddingLeft);
    if (pt && pt === pr && pr === pb && pb === pl) {
      classes.push(`p-${pt}`);
    } else {
      if (pt && pt === pb) classes.push(`py-${pt}`);
      else {
        if (pt) classes.push(`pt-${pt}`);
        if (pb) classes.push(`pb-${pb}`);
      }
      if (pl && pl === pr) classes.push(`px-${pl}`);
      else {
        if (pl) classes.push(`pl-${pl}`);
        if (pr) classes.push(`pr-${pr}`);
      }
    }

    // Font size
    const fs = Math.round(parseFloat(cs.fontSize));
    const fsMap = { 12: 'text-xs', 14: 'text-sm', 16: 'text-base', 18: 'text-lg', 20: 'text-xl', 24: 'text-2xl', 30: 'text-3xl', 36: 'text-4xl', 48: 'text-5xl' };
    if (fs) classes.push(fsMap[fs] || `text-[${fs}px]`);

    // Font weight
    const fw = parseInt(cs.fontWeight, 10);
    const fwMap = { 300: 'font-light', 400: 'font-normal', 500: 'font-medium', 600: 'font-semibold', 700: 'font-bold', 800: 'font-extrabold' };
    if (fwMap[fw] && fw !== 400) classes.push(fwMap[fw]);

    // Text align
    if (['center', 'right', 'justify'].includes(cs.textAlign)) classes.push(`text-${cs.textAlign}`);

    // Colors
    const textHex = rgbToHex(cs.color);
    if (textHex) classes.push(`text-[${textHex}]`);
    const bgHex = rgbToHex(cs.backgroundColor);
    if (bgHex) classes.push(`bg-[${bgHex}]`);

    // Border radius
    const br = Math.round(parseFloat(cs.borderRadius));
    if (br > 0) {
      if (br >= 999) classes.push('rounded-full');
      else if (br === 4) classes.push('rounded');
      else if (br === 6) classes.push('rounded-md');
      else if (br === 8) classes.push('rounded-lg');
      else if (br === 12) classes.push('rounded-xl');
      else if (br === 16) classes.push('rounded-2xl');
      else classes.push(`rounded-[${br}px]`);
    }

    // Border
    if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') {
      classes.push('border');
      const bc = rgbToHex(cs.borderTopColor);
      if (bc) classes.push(`border-[${bc}]`);
    }

    // Shadow & opacity
    if (cs.boxShadow && cs.boxShadow !== 'none') classes.push('shadow');
    const op = parseFloat(cs.opacity);
    if (!Number.isNaN(op) && op < 1) classes.push(`opacity-${Math.round(op * 100)}`);

    return classes.join(' ');
  }

  // =========================================================================
  // 2. PAGE SCANNERS (COLORS, FONTS, ASSETS)
  // =========================================================================
  function scanPageColors() {
    const counts = new Map();
    const els = document.querySelectorAll('body, body *');
    const limit = Math.min(els.length, 1500);
    for (let i = 0; i < limit; i++) {
      const el = els[i];
      if (el.id === 'cssnook-root-host') continue;
      const cs = window.getComputedStyle(el);
      for (const prop of ['color', 'backgroundColor', 'borderTopColor']) {
        const hex = rgbToHex(cs[prop]);
        if (hex) counts.set(hex, (counts.get(hex) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 36)
      .map(([hex, count]) => ({ hex, count }));
  }

  function scanPageFonts() {
    const fonts = new Map();
    const els = document.querySelectorAll('h1,h2,h3,h4,p,a,button,span,li,input');
    const limit = Math.min(els.length, 800);
    for (let i = 0; i < limit; i++) {
      const el = els[i];
      if (el.closest('#cssnook-root-host')) continue;
      const cs = window.getComputedStyle(el);
      const primary = cs.fontFamily.split(',')[0].replace(/['"]/g, '').trim();
      if (!primary) continue;
      const entry = fonts.get(primary) || { family: primary, weights: new Set(), sizes: new Set(), count: 0 };
      entry.weights.add(cs.fontWeight);
      entry.sizes.add(Math.round(parseFloat(cs.fontSize)) + 'px');
      entry.count++;
      fonts.set(primary, entry);
    }
    return [...fonts.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((f) => ({
        family: f.family,
        weights: [...f.weights].sort().slice(0, 5),
        sizes: [...f.sizes].slice(0, 5),
        count: f.count
      }));
  }

  function scanPageAssets() {
    const svgs = [];
    const seenSvg = new Set();
    document.querySelectorAll('svg').forEach((svg) => {
      if (svg.closest('#cssnook-root-host')) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;
      const clone = svg.cloneNode(true);
      if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const code = clone.outerHTML;
      if (seenSvg.has(code)) return;
      seenSvg.add(code);
      svgs.push({
        type: 'svg',
        code,
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      });
    });

    const imgs = [];
    const seenImg = new Set();
    document.querySelectorAll('img').forEach((img) => {
      if (img.closest('#cssnook-root-host')) return;
      const src = img.currentSrc || img.src;
      if (!src || seenImg.has(src)) return;
      const rect = img.getBoundingClientRect();
      if (rect.width < 16 || rect.height < 16) return;
      seenImg.add(src);
      imgs.push({
        type: 'img',
        src,
        width: Math.round(img.naturalWidth || rect.width),
        height: Math.round(img.naturalHeight || rect.height)
      });
    });

    return { svgs: svgs.slice(0, 40), imgs: imgs.slice(0, 30) };
  }

  // =========================================================================
  // 3. SHADOW DOM UI SETUP
  // =========================================================================
  const host = document.createElement('div');
  host.id = 'cssnook-root-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  const styles = document.createElement('style');
  styles.textContent = `
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif; }
    .cn-overlay { position: fixed; pointer-events: none; z-index: 10; transition: all 0.05s ease-out; display: none; }
    .cn-box-content { position: absolute; inset: 0; background: rgba(6, 182, 212, 0.14); border: 1.5px solid #06B6D4; border-radius: 2px; }
    .cn-tag-badge {
      position: absolute; top: -24px; left: 0; background: #0B1120; color: #38BDF8;
      font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 5px;
      white-space: nowrap; border: 1px solid rgba(56, 189, 248, 0.4);
      box-shadow: 0 4px 12px rgba(0,0,0,0.4); font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .cn-tag-badge span { color: #94A3B8; font-weight: 400; margin-left: 6px; }

    /* Floating Studio Bar */
    .cn-studio {
      position: fixed; top: 16px; right: 16px; width: 340px; max-height: calc(100vh - 32px);
      background: rgba(11, 17, 32, 0.96); backdrop-filter: blur(14px);
      border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 14px;
      color: #F8FAFC; pointer-events: auto; z-index: 30;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55); display: flex; flex-direction: column; overflow: hidden;
    }
    .cn-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 11px 14px; border-bottom: 1px solid rgba(148, 163, 184, 0.14);
      background: linear-gradient(135deg, rgba(6,182,212,0.12), rgba(99,102,241,0.12));
    }
    .cn-brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 13.5px; letter-spacing: -0.01em; }
    .cn-brand-dot {
      width: 22px; height: 22px; border-radius: 6px;
      background: linear-gradient(135deg, #06B6D4, #6366F1);
      display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: #fff;
      font-family: ui-monospace, monospace;
    }
    .cn-pro-pill {
      font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; cursor: pointer;
      background: linear-gradient(135deg, #06B6D4, #6366F1); color: #fff; border: none;
    }
    .cn-pro-pill.active { background: rgba(16, 185, 129, 0.2); color: #34D399; border: 1px solid rgba(52, 211, 153, 0.4); }
    .cn-close {
      background: transparent; border: none; color: #94A3B8; cursor: pointer;
      font-size: 16px; line-height: 1; padding: 4px; border-radius: 6px;
    }
    .cn-close:hover { background: rgba(255,255,255,0.08); color: #fff; }

    .cn-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 8px 10px; border-bottom: 1px solid rgba(148, 163, 184, 0.12); }
    .cn-tab {
      background: transparent; border: none; color: #94A3B8; font-size: 11.5px; font-weight: 600;
      padding: 6px 4px; border-radius: 8px; cursor: pointer; transition: all 0.15s;
    }
    .cn-tab:hover { color: #E2E8F0; background: rgba(255,255,255,0.05); }
    .cn-tab.active { background: rgba(6, 182, 212, 0.18); color: #38BDF8; }

    .cn-body { padding: 12px 14px; overflow-y: auto; max-height: calc(100vh - 140px); font-size: 12px; }
    .cn-hint {
      font-size: 11px; color: #94A3B8; background: rgba(255,255,255,0.04);
      padding: 8px 10px; border-radius: 8px; margin-bottom: 10px; line-height: 1.45;
      border: 1px solid rgba(148,163,184,0.1);
    }
    .cn-hint strong { color: #E2E8F0; }

    .cn-meta-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 8px; }
    .cn-sel {
      font-family: ui-monospace, monospace; font-size: 11.5px; color: #38BDF8; font-weight: 600;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .cn-dims { font-family: ui-monospace, monospace; font-size: 11px; color: #94A3B8; flex-shrink: 0; }

    .cn-code {
      background: #060A14; border: 1px solid rgba(148, 163, 184, 0.15); border-radius: 8px;
      padding: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px;
      line-height: 1.55; color: #E2E8F0; overflow-x: auto; max-height: 220px; overflow-y: auto;
      white-space: pre-wrap; word-break: break-word; margin-bottom: 10px;
    }
    .cn-code .k { color: #38BDF8; }
    .cn-code .v { color: #A5B4FC; }

    .cn-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
    .cn-btn {
      background: rgba(255,255,255,0.06); border: 1px solid rgba(148, 163, 184, 0.2);
      color: #F8FAFC; font-size: 11.5px; font-weight: 600; padding: 7px 10px;
      border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;
      transition: all 0.15s;
    }
    .cn-btn:hover { background: rgba(255,255,255,0.12); border-color: rgba(56,189,248,0.5); }
    .cn-btn.primary {
      background: linear-gradient(135deg, #06B6D4, #6366F1); border-color: transparent; color: #fff;
    }
    .cn-btn.primary:hover { filter: brightness(1.08); }
    .cn-btn.full { grid-column: 1 / -1; }

    .cn-swatches { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
    .cn-swatch {
      background: rgba(255,255,255,0.04); border: 1px solid rgba(148,163,184,0.14);
      border-radius: 8px; padding: 6px; cursor: pointer; transition: transform 0.12s;
    }
    .cn-swatch:hover { transform: translateY(-1px); border-color: #38BDF8; }
    .cn-swatch-color { height: 28px; border-radius: 5px; margin-bottom: 5px; border: 1px solid rgba(255,255,255,0.12); }
    .cn-swatch-hex { font-family: ui-monospace, monospace; font-size: 10.5px; color: #E2E8F0; text-align: center; }

    .cn-font-card {
      background: rgba(255,255,255,0.04); border: 1px solid rgba(148,163,184,0.14);
      border-radius: 8px; padding: 10px; margin-bottom: 8px;
    }
    .cn-font-name { font-size: 14px; font-weight: 700; color: #F8FAFC; margin-bottom: 4px; }
    .cn-font-meta { font-size: 11px; color: #94A3B8; }

    .cn-asset-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
    .cn-asset-card {
      background: rgba(255,255,255,0.04); border: 1px solid rgba(148,163,184,0.14);
      border-radius: 8px; padding: 8px; display: flex; flex-direction: column; align-items: center; gap: 6px;
      cursor: pointer;
    }
    .cn-asset-card:hover { border-color: #38BDF8; background: rgba(6,182,212,0.08); }
    .cn-asset-preview { width: 42px; height: 42px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .cn-asset-preview svg, .cn-asset-preview img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .cn-asset-dim { font-size: 10px; color: #94A3B8; font-family: ui-monospace, monospace; }

    .cn-toast {
      position: fixed; bottom: 20px; right: 20px; background: #0B1120; color: #34D399;
      border: 1px solid rgba(52, 211, 153, 0.45); padding: 9px 14px; border-radius: 10px;
      font-size: 12px; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,0.45);
      pointer-events: none; z-index: 40; opacity: 0; transform: translateY(8px); transition: all 0.18s;
    }
    .cn-toast.show { opacity: 1; transform: translateY(0); }

    /* Modal */
    .cn-modal-bg {
      position: fixed; inset: 0; background: rgba(2, 6, 23, 0.72); backdrop-filter: blur(6px);
      display: none; align-items: center; justify-content: center; pointer-events: auto; z-index: 50;
    }
    .cn-modal-bg.open { display: flex; }
    .cn-modal {
      width: 360px; background: #0F172A; border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 16px; padding: 20px; color: #F8FAFC; box-shadow: 0 24px 60px rgba(0,0,0,0.65);
    }
    .cn-modal h3 { margin: 0 0 6px; font-size: 16px; }
    .cn-modal p { margin: 0 0 12px; font-size: 12px; color: #94A3B8; line-height: 1.5; }
    .cn-price-box {
      background: rgba(6, 182, 212, 0.1); border: 1px solid rgba(6, 182, 212, 0.35);
      border-radius: 10px; padding: 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;
    }
    .cn-list { list-style: none; padding: 0; margin: 0 0 14px; font-size: 12px; color: #CBD5E1; }
    .cn-list li { margin-bottom: 5px; }
    .cn-input-row { display: flex; gap: 6px; margin-top: 10px; }
    .cn-input {
      flex: 1; background: #020617; border: 1px solid rgba(148,163,184,0.25); color: #fff;
      padding: 8px 10px; border-radius: 8px; font-size: 12px; outline: none;
    }
    .cn-input:focus { border-color: #38BDF8; }
    .cn-err { color: #F87171; font-size: 11px; margin-top: 6px; min-height: 14px; }
  `;
  shadow.appendChild(styles);

  const container = document.createElement('div');
  container.innerHTML = `
    <div class="cn-overlay" id="cn-overlay">
      <div class="cn-box-content"></div>
      <div class="cn-tag-badge" id="cn-badge"></div>
    </div>

    <div class="cn-studio" id="cn-studio">
      <div class="cn-header">
        <div class="cn-brand">
          <div class="cn-brand-dot">{}</div>
          <span>CSSNook</span>
          <button class="cn-pro-pill" id="cn-pro-btn">⚡ Pro</button>
        </div>
        <button class="cn-close" id="cn-close-btn" title="Close (Esc)">✕</button>
      </div>
      <div class="cn-tabs">
        <button class="cn-tab active" data-tab="inspect">Inspect</button>
        <button class="cn-tab" data-tab="colors">Colors</button>
        <button class="cn-tab" data-tab="fonts">Fonts</button>
        <button class="cn-tab" data-tab="assets">Assets</button>
      </div>
      <div class="cn-body" id="cn-body"></div>
    </div>

    <div class="cn-toast" id="cn-toast"></div>

    <div class="cn-modal-bg" id="cn-modal-bg">
      <div class="cn-modal">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3>⚡ Upgrade to CSSNook Pro</h3>
          <button class="cn-close" id="cn-modal-close">✕</button>
        </div>
        <p>Pay once, own forever. Unlock Tailwind conversion, bulk SVG exports & design tokens.</p>
        <div class="cn-price-box">
          <div>
            <div style="font-size:11px;font-weight:700;color:#38BDF8;letter-spacing:0.04em;">LIFETIME LICENSE</div>
            <div style="font-size:11px;color:#94A3B8;">No monthly subscription</div>
          </div>
          <div style="font-size:24px;font-weight:800;color:#fff;">$24</div>
        </div>
        <ul class="cn-list">
          <li>✓ 1-Click <strong>Tailwind CSS</strong> Class Converter</li>
          <li>✓ Copy Standalone <strong>HTML + CSS</strong> Component</li>
          <li>✓ Export Full <strong>Color Palette</strong> (CSS Vars / Tailwind)</li>
          <li>✓ <strong>Bulk Export All SVGs</strong> from Any Page</li>
        </ul>
        <button class="cn-btn primary full" id="cn-buy-btn">Get Pro License — $24 One-Time →</button>
        <div class="cn-input-row">
          <input class="cn-input" id="cn-key-input" placeholder="Paste your license key" />
          <button class="cn-btn" id="cn-activate-btn">Activate</button>
        </div>
        <div class="cn-err" id="cn-err"></div>
      </div>
    </div>
  `;
  shadow.appendChild(container);

  // =========================================================================
  // 4. STATE & RENDERING
  // =========================================================================
  let isPro = false;
  let activeTab = 'inspect';
  let hoveredEl = null;
  let pinnedEl = null;
  let toastTimer = null;

  const overlay = shadow.getElementById('cn-overlay');
  const badge = shadow.getElementById('cn-badge');
  const bodyEl = shadow.getElementById('cn-body');
  const toastEl = shadow.getElementById('cn-toast');
  const proBtn = shadow.getElementById('cn-pro-btn');
  const modalBg = shadow.getElementById('cn-modal-bg');
  const errEl = shadow.getElementById('cn-err');

  chrome.storage.local.get(['cssnook_pro'], (res) => {
    isPro = Boolean(res && res.cssnook_pro);
    updateProBadge();
    renderTab();
  });

  function updateProBadge() {
    if (isPro) {
      proBtn.textContent = '✓ PRO';
      proBtn.classList.add('active');
    } else {
      proBtn.textContent = '⚡ Pro';
      proBtn.classList.remove('active');
    }
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg || 'Copied to clipboard!');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(successMsg || 'Copied to clipboard!');
    }
  }

  function downloadFile(filename, content, mime = 'text/plain') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function updateOverlay(el) {
    if (!el || el.nodeType !== 1 || el.closest('#cssnook-root-host')) {
      overlay.style.display = 'none';
      return;
    }
    const r = el.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.top = `${r.top}px`;
    overlay.style.left = `${r.left}px`;
    overlay.style.width = `${r.width}px`;
    overlay.style.height = `${r.height}px`;
    badge.innerHTML = `${getSelectorLabel(el)}<span>${Math.round(r.width)} × ${Math.round(r.height)}px</span>`;
  }

  function renderInspectTab() {
    const target = pinnedEl || hoveredEl;
    if (!target) {
      bodyEl.innerHTML = `
        <div class="cn-hint">
          <strong>Hover</strong> any element on the page to inspect its CSS &amp; Tailwind.<br/>
          <strong>Click</strong> an element to pin it. Press <strong>Esc</strong> to close.
        </div>
      `;
      return;
    }

    const r = target.getBoundingClientRect();
    const rules = extractCleanCSS(target);
    const cssText = formatCSSBlock(target, rules);
    const twText = convertToTailwind(target);
    const twPreview = isPro ? twText : (twText.split(' ').slice(0, 5).join(' ') + (twText.split(' ').length > 5 ? ' … (Pro)' : ''));

    const highlightedRules = rules
      .map((item) => `  <span class="k">${item.prop}</span>: <span class="v">${item.val}</span>;`)
      .join('\n');

    bodyEl.innerHTML = `
      <div class="cn-meta-row">
        <div class="cn-sel" title="${getSelectorLabel(target)}">${pinnedEl ? '📌 ' : ''}${getSelectorLabel(target)}</div>
        <div class="cn-dims">${Math.round(r.width)} × ${Math.round(r.height)}px</div>
      </div>

      <div class="cn-code">${highlightedRules || '/* No custom styles */'}</div>

      <div style="font-size:10.5px;color:#94A3B8;margin-bottom:4px;font-weight:600;">TAILWIND CLASSES ${isPro ? '' : '🔒 PRO'}</div>
      <div class="cn-code" style="max-height:70px;color:#38BDF8;">${twPreview || '—'}</div>

      <div class="cn-actions">
        <button class="cn-btn primary" id="cn-copy-css">Copy CSS</button>
        <button class="cn-btn" id="cn-copy-tw">${isPro ? 'Copy Tailwind' : '🔒 Copy Tailwind'}</button>
        <button class="cn-btn" id="cn-copy-html">${isPro ? 'Copy HTML+CSS' : '🔒 HTML + CSS'}</button>
        <button class="cn-btn" id="cn-parent-btn">↑ Parent</button>
      </div>
      ${pinnedEl ? `<button class="cn-btn full" id="cn-unpin-btn">Unpin Element</button>` : ''}
    `;

    shadow.getElementById('cn-copy-css').onclick = () => copyText(cssText, '✓ Clean CSS copied!');
    shadow.getElementById('cn-copy-tw').onclick = () => {
      if (!isPro) return openModal();
      copyText(twText, '✓ Tailwind classes copied!');
    };
    shadow.getElementById('cn-copy-html').onclick = () => {
      if (!isPro) return openModal();
      const snippet = `<style>\n${cssText}\n</style>\n${target.outerHTML}`;
      copyText(snippet, '✓ HTML + CSS component copied!');
    };
    shadow.getElementById('cn-parent-btn').onclick = () => {
      if (target.parentElement && target.parentElement !== document.documentElement) {
        pinnedEl = target.parentElement;
        updateOverlay(pinnedEl);
        renderInspectTab();
      }
    };
    const unpinBtn = shadow.getElementById('cn-unpin-btn');
    if (unpinBtn) {
      unpinBtn.onclick = () => {
        pinnedEl = null;
        renderInspectTab();
      };
    }
  }

  function renderColorsTab() {
    const colors = scanPageColors();
    bodyEl.innerHTML = `
      <div class="cn-hint">Found <strong>${colors.length} colors</strong> on this page. Click any swatch to copy HEX.</div>
      <div class="cn-swatches" id="cn-swatches"></div>
      <div class="cn-actions">
        <button class="cn-btn primary" id="cn-exp-vars">${isPro ? 'Export CSS Vars' : '🔒 CSS Variables'}</button>
        <button class="cn-btn" id="cn-exp-tw">${isPro ? 'Tailwind Config' : '🔒 Tailwind Config'}</button>
      </div>
    `;
    const grid = shadow.getElementById('cn-swatches');
    colors.forEach((c) => {
      const card = document.createElement('div');
      card.className = 'cn-swatch';
      card.innerHTML = `<div class="cn-swatch-color" style="background:${c.hex}"></div><div class="cn-swatch-hex">${c.hex}</div>`;
      card.onclick = () => copyText(c.hex, `✓ Copied ${c.hex}`);
      grid.appendChild(card);
    });

    shadow.getElementById('cn-exp-vars').onclick = () => {
      if (!isPro) return openModal();
      const css = `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c.hex};`).join('\n')}\n}`;
      copyText(css, '✓ CSS Variables copied!');
    };
    shadow.getElementById('cn-exp-tw').onclick = () => {
      if (!isPro) return openModal();
      const tw = `colors: {\n${colors.map((c, i) => `  brand${i + 1}: '${c.hex}',`).join('\n')}\n}`;
      copyText(tw, '✓ Tailwind config copied!');
    };
  }

  function renderFontsTab() {
    const fonts = scanPageFonts();
    bodyEl.innerHTML = `
      <div class="cn-hint">Detected <strong>${fonts.length} font families</strong> across headings and body text.</div>
      ${fonts.map((f) => `
        <div class="cn-font-card">
          <div class="cn-font-name" style="font-family:'${f.family}', sans-serif">${f.family}</div>
          <div class="cn-font-meta">Weights: ${f.weights.join(', ')} • Sizes: ${f.sizes.join(', ')}</div>
        </div>
      `).join('')}
    `;
  }

  function renderAssetsTab() {
    const { svgs, imgs } = scanPageAssets();
    bodyEl.innerHTML = `
      <div class="cn-hint">Found <strong>${svgs.length} SVGs</strong> and <strong>${imgs.length} images</strong>. Click any SVG to copy its code.</div>
      <div class="cn-asset-grid" id="cn-svg-grid"></div>
      ${svgs.length ? `<button class="cn-btn primary full" id="cn-bulk-svg">${isPro ? `Download All ${svgs.length} SVGs (.html)` : `🔒 Bulk Export All ${svgs.length} SVGs`}</button>` : ''}
    `;
    const grid = shadow.getElementById('cn-svg-grid');
    svgs.forEach((s) => {
      const card = document.createElement('div');
      card.className = 'cn-asset-card';
      card.innerHTML = `<div class="cn-asset-preview">${s.code}</div><div class="cn-asset-dim">${s.width}×${s.height}</div>`;
      card.onclick = () => copyText(s.code, '✓ SVG code copied!');
      grid.appendChild(card);
    });
    const bulkBtn = shadow.getElementById('cn-bulk-svg');
    if (bulkBtn) {
      bulkBtn.onclick = () => {
        if (!isPro) return openModal();
        const html = `<!DOCTYPE html><html><body style="background:#0f172a;color:#fff;font-family:sans-serif;padding:24px;"><h2>CSSNook SVG Export (${svgs.length} icons)</h2><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:16px;">${svgs.map((s) => `<div style="background:#1e293b;padding:16px;border-radius:10px;text-align:center;">${s.code}</div>`).join('')}</div></body></html>`;
        downloadFile('cssnook-svgs.html', html, 'text/html');
        showToast(`✓ Downloaded ${svgs.length} SVGs!`);
      };
    }
  }

  function renderTab() {
    if (activeTab === 'inspect') renderInspectTab();
    else if (activeTab === 'colors') renderColorsTab();
    else if (activeTab === 'fonts') renderFontsTab();
    else if (activeTab === 'assets') renderAssetsTab();
  }

  // =========================================================================
  // 5. EVENTS & LIFECYCLE
  // =========================================================================
  function openModal() {
    errEl.textContent = '';
    modalBg.classList.add('open');
  }
  function closeModal() {
    modalBg.classList.remove('open');
  }

  proBtn.onclick = () => { if (!isPro) openModal(); };
  shadow.getElementById('cn-modal-close').onclick = closeModal;
  shadow.getElementById('cn-buy-btn').onclick = () => window.open(CHECKOUT_URL, '_blank', 'noopener');
  shadow.getElementById('cn-activate-btn').onclick = () => {
    const key = shadow.getElementById('cn-key-input').value.trim();
    if (!key) {
      errEl.textContent = 'Please paste your license key.';
      return;
    }
    errEl.textContent = 'Verifying…';
    chrome.runtime.sendMessage({ type: 'CSSNOOK_ACTIVATE_LICENSE', licenseKey: key }, (res) => {
      if (res && res.ok) {
        isPro = true;
        updateProBadge();
        closeModal();
        renderTab();
        showToast('🎉 CSSNook Pro Activated!');
      } else {
        errEl.textContent = (res && res.error) || 'Invalid license key.';
      }
    });
  };

  shadow.querySelectorAll('.cn-tab').forEach((btn) => {
    btn.onclick = () => {
      shadow.querySelectorAll('.cn-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeTab = btn.dataset.tab;
      if (activeTab !== 'inspect') overlay.style.display = 'none';
      renderTab();
    };
  });

  function onMouseMove(e) {
    if (activeTab !== 'inspect' || pinnedEl) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === host || el.closest('#cssnook-root-host')) return;
    if (el !== hoveredEl) {
      hoveredEl = el;
      updateOverlay(el);
      renderInspectTab();
    }
  }

  function onClick(e) {
    if (activeTab !== 'inspect') return;
    if (e.target === host || (e.composedPath && e.composedPath().includes(host))) return;
    e.preventDefault();
    e.stopPropagation();
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === host) return;
    pinnedEl = pinnedEl === el ? null : el;
    updateOverlay(pinnedEl || hoveredEl);
    renderInspectTab();
    showToast(pinnedEl ? '📌 Element pinned! Click Copy CSS / Tailwind.' : 'Unpinned');
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') destroy();
  }

  function destroy() {
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);
    host.remove();
    window.__CSSNOOK_INSTANCE__ = null;
  }

  shadow.getElementById('cn-close-btn').onclick = destroy;
  document.addEventListener('mousemove', onMouseMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);

  renderTab();
  window.__CSSNOOK_INSTANCE__ = { destroy };
})();
