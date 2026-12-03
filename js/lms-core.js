/**
 * Easy Deals LMS Core – Global Search + Universal Lead Profile
 * Development branch only. Does not change production.
 * Depends on: global `sb` (Supabase client) and logged-in user context.
 */
(function (window) {
  'use strict';

  const LMS = {
    version: '0.1.0-dev',
    openProfile: null,
    searchTimer: null,
    panelEl: null,
    overlayEl: null
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>')
      .replace(/"/g, '"').replace(/'/g, '&#39;');
  }
  function ph10(s) { return String(s || '').replace(/\D/g, '').slice(-10); }
  function isMobile() { return window.matchMedia('(max-width: 768px)').matches; }

  function ensureSearchBar() {
    if ($('#lms-global-search')) return;
    const header = document.querySelector('header') || document.querySelector('.hl');
    if (!header) return;

    const wrap = document.createElement('div');
    wrap.id = 'lms-search-wrap';
    wrap.innerHTML = `
      <div class="lms-search-box">
        <input id="lms-global-search" type="search" placeholder="Search name, mobile, property, ID…" autocomplete="off" />
        <div id="lms-search-results" class="lms-search-results" hidden></div>
      </div>`;
    header.appendChild(wrap);

    const input = $('#lms-global-search');
    input.addEventListener('input', onSearchInput);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeResults();
    });
    document.addEventListener('click', function (e) {
      if (!wrap.contains(e.target)) closeResults();
    });
  }

  function onSearchInput() {
    clearTimeout(LMS.searchTimer);
    const q = $('#lms-global-search').value.trim();
    if (q.length < 2) { closeResults(); return; }
    LMS.searchTimer = setTimeout(function () { runSearch(q); }, 220);
  }

  function closeResults() {
    const box = $('#lms-search-results');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }

  async function runSearch(q) {
    const box = $('#lms-search-results');
    if (!box || !window.sb) return;
    box.hidden = false;
    box.innerHTML = '<div class="lms-sr-loading">Searching…</div>';

    const digits = q.replace(/\D/g, '');
    const results = [];

    try {
      let ownerQ = sb.from('leads').select('id,name,phone,phone2,status,tc_id,fe_id,property,locality').limit(15);
      if (digits.length >= 4) {
        ownerQ = ownerQ.or(`phone.ilike.%${digits}%,phone2.ilike.%${digits}%`);
      } else {
        ownerQ = ownerQ.or(`name.ilike.%${q}%,property.ilike.%${q}%,locality.ilike.%${q}%`);
      }
      const { data: owners } = await ownerQ;
      (owners || []).forEach(o => results.push({
        type: 'owner', id: o.id, name: o.name || 'Owner',
        mobile: o.phone || o.phone2 || '', status: o.status,
        assigned: o.tc_id || o.fe_id, property: [o.property, o.locality].filter(Boolean).join(', ')
      }));

      let buyerQ = sb.from('buyer_leads').select('id,code,buyer_name,buyer_phone,status,assigned_to,property_id').limit(15);
      if (digits.length >= 4) {
        buyerQ = buyerQ.ilike('buyer_phone', '%' + digits + '%');
      } else {
        buyerQ = buyerQ.or(`buyer_name.ilike.%${q}%,code.ilike.%${q}%`);
      }
      const { data: buyers } = await buyerQ;
      (buyers || []).forEach(b => results.push({
        type: 'buyer', id: b.id, name: b.buyer_name || b.code || 'Buyer',
        mobile: b.buyer_phone || '', status: b.status,
        assigned: b.assigned_to, property: b.property_id || ''
      }));

      let propQ = sb.from('properties').select('id,project,owner_name,owner_phone,locality,status,address').limit(10);
      if (digits.length >= 4) {
        propQ = propQ.ilike('owner_phone', '%' + digits + '%');
      } else {
        propQ = propQ.or(`id.ilike.%${q}%,project.ilike.%${q}%,locality.ilike.%${q}%,address.ilike.%${q}%,owner_name.ilike.%${q}%`);
      }
      const { data: props } = await propQ;
      (props || []).forEach(p => results.push({
        type: 'property', id: p.id, name: p.project || p.id,
        mobile: p.owner_phone || '', status: p.status,
        assigned: null, property: [p.locality, p.address].filter(Boolean).join(', ')
      }));

    } catch (err) {
      box.innerHTML = '<div class="lms-sr-error">Search failed. Try again.</div>';
      return;
    }

    if (!results.length) {
      box.innerHTML = '<div class="lms-sr-empty">No matches</div>';
      return;
    }

    box.innerHTML = results.map(r => `
      <button type="button" class="lms-sr-item" data-type="${esc(r.type)}" data-id="${esc(r.id)}">
        <span class="lms-sr-type">${esc(r.type)}</span>
        <span class="lms-sr-name">${esc(r.name)}</span>
        <span class="lms-sr-meta">${esc(r.mobile)} · ${esc(r.status || '')}</span>
        <span class="lms-sr-prop">${esc(r.property || '')}</span>
      </button>`).join('');

    box.querySelectorAll('.lms-sr-item').forEach(btn => {
      btn.addEventListener('click', function () {
        closeResults();
        openUniversalProfile(btn.dataset.type, btn.dataset.id);
      });
    });
  }

  function ensurePanel() {
    if (LMS.panelEl) return;
    const overlay = document.createElement('div');
    overlay.id = 'lms-overlay';
    overlay.hidden = true;
    overlay.innerHTML = `
      <div id="lms-panel" role="dialog" aria-modal="true">
        <div class="lms-panel-header">
          <button type="button" class="lms-close" id="lms-close">← Back</button>
          <div id="lms-panel-title">Lead</div>
        </div>
        <div id="lms-panel-body">Loading…</div>
      </div>`;
    document.body.appendChild(overlay);
    LMS.overlayEl = overlay;
    LMS.panelEl = $('#lms-panel', overlay);
    $('#lms-close', overlay).addEventListener('click', closeProfile);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay && !isMobile()) closeProfile();
    });
  }

  function openUniversalProfile(type, id) {
    ensurePanel();
    LMS.openProfile = { type, id };
    LMS.overlayEl.hidden = false;
    document.body.classList.add('lms-profile-open');
    if (isMobile()) LMS.overlayEl.classList.add('lms-mobile');
    else LMS.overlayEl.classList.remove('lms-mobile');
    $('#lms-panel-body').innerHTML = '<div class="lms-loading">Loading profile…</div>';
    loadProfile(type, id);
  }

  function closeProfile() {
    if (LMS.overlayEl) LMS.overlayEl.hidden = true;
    document.body.classList.remove('lms-profile-open');
    LMS.openProfile = null;
  }

  async function loadProfile(type, id) {
    const body = $('#lms-panel-body');
    if (!window.sb) {
      body.innerHTML = '<div class="lms-error">Not connected</div>';
      return;
    }
    try {
      if (type === 'owner') {
        const { data: lead, error } = await sb.from('leads').select('*').eq('id', id).single();
        if (error || !lead) throw error || new Error('Lead not found');
        renderOwnerProfile(lead);
      } else if (type === 'buyer') {
        const { data: lead, error } = await sb.from('buyer_leads').select('*').eq('id', id).single();
        if (error || !lead) throw error || new Error('Buyer not found');
        let prop = null;
        if (lead.property_id) {
          const { data: p } = await sb.from('properties').select('*').eq('id', lead.property_id).single();
          prop = p;
        }
        renderBuyerProfile(lead, prop);
      } else if (type === 'property') {
        const { data: prop, error } = await sb.from('properties').select('*').eq('id', id).single();
        if (error || !prop) throw error || new Error('Property not found');
        renderPropertyProfile(prop);
      }
    } catch (e) {
      body.innerHTML = `<div class="lms-error">Could not load profile.<br>${esc(e.message || e)}</div>`;
    }
  }

  function renderOwnerProfile(l) {
    $('#lms-panel-title').textContent = l.name || 'Owner Lead';
    const mobile = l.phone || l.phone2 || '';
    $('#lms-panel-body').innerHTML = `
      <div class="lms-profile">
        <div class="lms-badge">Owner</div>
        <div class="lms-status">${esc(l.status || '')}</div>
        <div class="lms-name">${esc(l.name || '')}</div>
        <div class="lms-mobile">${esc(mobile)}</div>
        <div class="lms-quick">
          ${mobile ? `<a class="lms-btn call" href="tel:${esc(mobile)}">Call</a>` : ''}
          ${mobile ? `<a class="lms-btn wa" href="https://wa.me/91${ph10(mobile)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
          <button type="button" class="lms-btn" data-act="status">Status</button>
          <button type="button" class="lms-btn" data-act="remark">Remark</button>
          <button type="button" class="lms-btn" data-act="follow">Follow-up</button>
        </div>
        <div class="lms-section">
          <div class="lms-label">Property</div>
          <div>${esc([l.property, l.locality, l.bhk].filter(Boolean).join(' · ') || '—')}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Next follow-up</div>
          <div>${esc(l.follow_date || '—')}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Remarks</div>
          <div class="lms-remarks">${esc(l.remarks || 'No remarks yet')}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Activity</div>
          <div id="lms-timeline" class="lms-timeline">Loading history…</div>
        </div>
      </div>`;
    loadOwnerTimeline(l.id);
  }

  function renderBuyerProfile(b, prop) {
    $('#lms-panel-title').textContent = b.buyer_name || b.code || 'Buyer Lead';
    const mobile = b.buyer_phone || '';
    const propLabel = prop
      ? [prop.id, prop.project, prop.locality].filter(Boolean).join(' · ')
      : (b.property_id || 'No property linked');
    $('#lms-panel-body').innerHTML = `
      <div class="lms-profile">
        <div class="lms-badge buyer">Buyer</div>
        <div class="lms-status">${esc(b.status || '')}</div>
        <div class="lms-name">${esc(b.buyer_name || '')}</div>
        <div class="lms-mobile">${esc(mobile)}</div>
        <div class="lms-quick">
          ${mobile ? `<a class="lms-btn call" href="tel:${esc(mobile)}">Call</a>` : ''}
          ${mobile ? `<a class="lms-btn wa" href="https://wa.me/91${ph10(mobile)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
          <button type="button" class="lms-btn" data-act="status">Status</button>
          <button type="button" class="lms-btn" data-act="remark">Remark</button>
          <button type="button" class="lms-btn" data-act="follow">Follow-up</button>
        </div>
        <div class="lms-section">
          <div class="lms-label">Enquired property (locked)</div>
          <div class="lms-prop-lock">${esc(propLabel)}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Source</div>
          <div>${esc(b.source || '—')}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Next follow-up</div>
          <div>${esc(b.next_fu || '—')}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Remarks</div>
          <div class="lms-remarks">${esc(b.remarks || 'No remarks yet')}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Activity</div>
          <div id="lms-timeline" class="lms-timeline">Loading history…</div>
        </div>
      </div>`;
    loadBuyerTimeline(b.id);
  }

  function renderPropertyProfile(p) {
    $('#lms-panel-title').textContent = p.project || p.id;
    $('#lms-panel-body').innerHTML = `
      <div class="lms-profile">
        <div class="lms-badge property">Property</div>
        <div class="lms-status">${esc(p.status || '')}</div>
        <div class="lms-name">${esc(p.project || p.id)}</div>
        <div class="lms-section">
          <div class="lms-label">Owner</div>
          <div>${esc(p.owner_name || '—')} ${p.owner_phone ? '· ' + esc(p.owner_phone) : ''}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Location</div>
          <div>${esc([p.locality, p.address, p.city].filter(Boolean).join(', ') || '—')}</div>
        </div>
        <div class="lms-section">
          <div class="lms-label">Details</div>
          <div>${esc([p.bhk, p.ptype, p.sqft ? p.sqft + ' sqft' : ''].filter(Boolean).join(' · ') || '—')}</div>
        </div>
      </div>`;
  }

  async function loadOwnerTimeline(leadId) {
    const el = $('#lms-timeline');
    if (!el) return;
    try {
      const { data: calls } = await sb.from('calls')
        .select('id,outcome,duration_sec,created_at,by_id')
        .eq('lead_id', leadId).order('created_at', { ascending: false }).limit(30);
      const items = (calls || []).map(c => ({
        at: c.created_at,
        text: `Call · ${c.outcome || ''} ${c.duration_sec ? '(' + c.duration_sec + 's)' : ''}`
      }));
      el.innerHTML = items.length
        ? items.map(i => `<div class="lms-tl-item"><span class="lms-tl-time">${esc(formatWhen(i.at))}</span> ${esc(i.text)}</div>`).join('')
        : '<div class="lms-tl-empty">No activity yet</div>';
    } catch (e) {
      el.innerHTML = '<div class="lms-tl-empty">History unavailable</div>';
    }
  }

  async function loadBuyerTimeline(buyerId) {
    const el = $('#lms-timeline');
    if (!el) return;
    try {
      const { data: hist } = await sb.from('buyer_history')
        .select('id,at,status,note,by_id')
        .eq('buyer_id', buyerId).order('at', { ascending: false }).limit(40);
      const items = (hist || []).map(h => ({
        at: h.at,
        text: [h.status, h.note].filter(Boolean).join(' · ')
      }));
      el.innerHTML = items.length
        ? items.map(i => `<div class="lms-tl-item"><span class="lms-tl-time">${esc(formatWhen(i.at))}</span> ${esc(i.text)}</div>`).join('')
        : '<div class="lms-tl-empty">No activity yet</div>';
    } catch (e) {
      el.innerHTML = '<div class="lms-tl-empty">History unavailable</div>';
    }
  }

  function formatWhen(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) { return iso; }
  }

  function init() {
    ensureSearchBar();
    ensurePanel();
    console.info('[LMS] core', LMS.version, 'ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 50);
  }

  window.LMS = {
    init,
    open: openUniversalProfile,
    close: closeProfile,
    version: LMS.version
  };
})(window);
