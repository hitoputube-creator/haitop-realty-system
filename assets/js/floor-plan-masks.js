/* Shared percent-coordinate SVG masks for quotes and unit guides. No image or database writes. */
(function () {
  'use strict';
  if (window.FloorPlanMasks) return;
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = value => Math.max(0, Math.min(100, Number(value) || 0));
  function normalize(value) {
    if (typeof value === 'string') { try { value = JSON.parse(value); } catch (_) { value = []; } }
    if (!Array.isArray(value)) return [];
    return value.map((m, index) => {
      if (!m || typeof m !== 'object') return null;
      const x = clamp(m.x), y = clamp(m.y);
      return { index, x, y, w: Math.min(clamp(m.w), 100 - x), h: Math.min(clamp(m.h), 100 - y),
        color: /^#[0-9a-fA-F]{6}$/.test(m.color || '') ? m.color : '#ffffff' };
    }).filter(m => m && m.w > 0 && m.h > 0);
  }
  function appendTo(target, masks, options = {}) {
    normalize(masks).forEach(m => {
      const rect = document.createElementNS(NS, 'rect');
      const attrs = { x: m.x, y: m.y, width: m.w, height: m.h, fill: m.color, 'data-mask': m.index };
      if (m.index === options.selectedIndex && options.selectedClass) attrs.class = options.selectedClass;
      Object.entries(attrs).forEach(([key, value]) => rect.setAttribute(key, String(value)));
      target.appendChild(rect);
    });
    return target;
  }
  function svgMarkup(masks) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ug-plan-masks');
    svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden');
    appendTo(svg, masks);
    return svg.outerHTML;
  }
  function customerOf(floor) {
    if (!floor) return '';
    const name = floor.file_name || floor.name || floor.title || '';
    return String(floor._customerOf || floor.customerOf || floor.customer_of || (String(name).match(/\[고객용:([^\]]+)\]/) || [])[1] || '');
  }
  window.FloorPlanMasks = { normalize, appendTo, svgMarkup, customerOf };
})();
