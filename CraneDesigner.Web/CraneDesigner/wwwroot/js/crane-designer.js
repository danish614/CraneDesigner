(function () {
    'use strict';

    const State = {
        currentId: null,
        designs: [],
        geometry: null,
        isDirty: false,
        zoom: 1,
        options: {
            showDimensions: true,
            showTitleBlock: true,
            showGrid: false
        }
    };

    const Api = {
        async list(search) {
            const url = '/api/designs' + (search ? ('?search=' + encodeURIComponent(search)) : '');
            const resp = await fetch(url);
            return await resp.json();
        },
        async get(id) {
            const resp = await fetch('/api/designs/' + id);
            return await resp.json();
        },
        async preview(payload) {
            const resp = await fetch('/api/designs/preview-geometry', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            return await resp.json();
        },
        async create(payload) {
            const resp = await fetch('/api/designs', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            return await resp.json();
        },
        async update(id, payload) {
            const resp = await fetch('/api/designs/' + id, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            return await resp.json();
        },
        async remove(id) {
            const resp = await fetch('/api/designs/' + id, { method: 'DELETE' });
            return await resp.json();
        }
    };

    const Toast = {
        show(message, type) {
            const el = document.createElement('div');
            el.className = 'cd-toast ' + (type ? 'cd-toast-' + type : '');
            el.textContent = message;
            document.getElementById('toastContainer').appendChild(el);
            setTimeout(() => el.remove(), 3200);
        },
        ok(m) { this.show(m, 'success'); },
        err(m) { this.show(m, 'error'); }
    };

    const Loader = {
        count: 0,
        show(message) {
            this.count++;
            const el = document.getElementById('appLoader');
            const txt = document.getElementById('appLoaderText');
            if (txt) txt.textContent = message || 'Loading';
            if (el) el.hidden = false;
        },
        hide() {
            this.count = Math.max(0, this.count - 1);
            if (this.count === 0) {
                const el = document.getElementById('appLoader');
                if (el) el.hidden = true;
            }
        }
    };

    async function withLoader(message, fn) {
        Loader.show(message);
        try {
            return await fn();
        } finally {
            Loader.hide();
        }
    }

    function $(id) { return document.getElementById(id); }

    function readForm() {
        return {
            name: $('fName').value.trim(),
            capacityTons: parseInt($('fCapacity').value, 10) || 0,
            spanMillimeters: parseInt($('fSpan').value, 10) || 0,
            liftingHeightMillimeters: parseInt($('fLift').value, 10) || 0,
            hookApproachLeftMillimeters: parseInt($('fHookL').value, 10) || 0,
            hookApproachRightMillimeters: parseInt($('fHookR').value, 10) || 0,
            femHoistGroup: $('fFem').value,
            notes: $('fNotes').value
        };
    }

    function writeForm(d) {
        $('fName').value = d.name || '';
        $('fCapacity').value = d.capacityTons || '';
        $('fSpan').value = d.spanMillimeters || '';
        $('fLift').value = d.liftingHeightMillimeters || '';
        $('fHookL').value = d.hookApproachLeftMillimeters || '';
        $('fHookR').value = d.hookApproachRightMillimeters || '';
        $('fFem').value = d.femHoistGroup || 'M5';
        $('fNotes').value = d.notes || '';
    }

    function setStatus(kind) {
        const el = $('statusBadge');
        if (kind === 'saved') { el.className = 'cd-status cd-status-saved'; el.textContent = 'Saved'; }
        else if (kind === 'dirty') { el.className = 'cd-status cd-status-dirty'; el.textContent = 'Unsaved changes'; }
        else { el.className = 'cd-status cd-status-new'; el.textContent = 'Unsaved'; }
    }

    function setTitle(name) {
        $('designTitle').textContent = name || 'Untitled Design';
    }

    function updateDwgNumber() {
        $('dwgNo').textContent = State.currentId ? 'CRN-' + String(State.currentId).padStart(4, '0') : 'CRN-NEW';
    }

    function showFormErrors(messages) {
        const el = $('formErrors');
        if (!messages || !messages.length) { el.hidden = true; el.innerHTML = ''; return; }
        el.hidden = false;
        el.innerHTML = '<ul>' + messages.map(m => '<li>' + escapeHtml(m) + '</li>').join('') + '</ul>';
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    async function refreshList() {
        const search = $('searchBox').value.trim();
        const r = await withLoader('Loading designs', () => Api.list(search));
        if (!r || !r.success) { Toast.err('Failed to load designs.'); return; }
        State.designs = r.data || [];
        renderList();
    }

    function renderList() {
        const ul = $('designsList');
        const empty = $('designsEmpty');
        ul.innerHTML = '';
        if (!State.designs.length) { empty.hidden = false; return; }
        empty.hidden = true;
        for (const d of State.designs) {
            const li = document.createElement('li');
            li.className = 'cd-design-card' + (d.id === State.currentId ? ' active' : '');
            li.dataset.id = d.id;
            const dt = d.updatedAtUtc ? new Date(d.updatedAtUtc).toLocaleDateString() : '';
            li.innerHTML =
                '<div class="cd-dc-name">' + escapeHtml(d.name) + '</div>' +
                '<div class="cd-dc-specs">' +
                    '<span class="cd-dc-spec">' + d.capacityTons + ' t</span>' +
                    '<span class="cd-dc-spec">' + d.spanMillimeters + ' mm span</span>' +
                    '<span class="cd-dc-spec">' + d.liftingHeightMillimeters + ' mm lift</span>' +
                '</div>' +
                (dt ? '<div class="cd-dc-date">Updated ' + dt + '</div>' : '');
            li.addEventListener('click', () => loadDesign(d.id));
            ul.appendChild(li);
        }
    }

    async function loadDesign(id) {
        const r = await withLoader('Opening design', () => Api.get(id));
        if (!r || !r.success) { Toast.err('Failed to load design.'); return; }
        writeForm(r.data);
        State.currentId = id;
        State.isDirty = false;
        setStatus('saved');
        setTitle(r.data.name);
        $('btnDelete').disabled = false;
        $('btnDownloadDxf').disabled = false;
        updateDwgNumber();
        renderList();
        shouldFitNextRender = true;
        await refreshPreview();
    }

    function newDesign() {
        State.currentId = null;
        State.isDirty = false;
        const defaults = {
            name: 'New Design',
            capacityTons: 10,
            spanMillimeters: 25000,
            liftingHeightMillimeters: 7900,
            hookApproachLeftMillimeters: 920,
            hookApproachRightMillimeters: 1150,
            femHoistGroup: 'M5',
            notes: ''
        };
        writeForm(defaults);
        setStatus('new');
        setTitle(defaults.name);
        $('btnDelete').disabled = true;
        $('btnDownloadDxf').disabled = true;
        updateDwgNumber();
        renderList();
        $('svgContainer').innerHTML = '';
        shouldFitNextRender = true;
        refreshPreview();
    }

    let previewTimer = null;
    function queuePreview() {
        if (previewTimer) clearTimeout(previewTimer);
        previewTimer = setTimeout(refreshPreview, 180);
    }

    async function refreshPreview() {
        const payload = readForm();
        const r = await Api.preview(payload);
        if (!r || !r.success) {
            const msgs = r && (r.validationErrors || (r.error ? [r.error] : ['Unknown error.']));
            showFormErrors(msgs);
            return;
        }
        showFormErrors(null);
        State.geometry = r.data;
        renderDerivedTable(r.data);
        renderSvg(r.data, payload.name);
    }

    function renderDerivedTable(g) {
        const sections = [
            { title: 'FRONT ELEVATION', rows: [
                ['Rail extension', g.railExtension, 'Front view'],
                ['Girder depth', g.girderDepth, 'Front + End view'],
                ['Wall clearance', g.wallClearance, 'Front view'],
                ['Hook block size', g.hookBlockSize, 'Front + End view']
            ]},
            { title: 'END VIEW', rows: [
                ['Bridge width', g.bridgeWidth, 'End + Plan view'],
                ['Trolley width', g.trolleyWidth, 'End view'],
                ['Trolley height', g.trolleyHeight, 'End view']
            ]},
            { title: 'PLAN VIEW', rows: [
                ['Girder width', g.girderWidth, 'Plan view'],
                ['End truck length', g.endTruckLength, 'Plan view (shape)'],
                ['End truck height', g.endTruckHeight, 'Plan view (shape)']
            ]},
            { title: 'TECHNICAL DATA BOX', rows: [
                ['Trolley weight', g.trolleyWeightTons, 'Tech Data box'],
                ['Crane weight', g.craneWeightTons, 'Tech Data box'],
                ['Wheel load (max)', g.wheelLoadKn, 'Tech Data + Plan view']
            ]}
        ];

        const renderRow = r => {
            const dv = r[1];
            const location = r[2] || '';
            const flag = dv.isEstimate
                ? '<span class="cd-flag-est" title="' + escapeHtml(dv.source) + '">EST</span>'
                : '<span class="cd-flag-ref" title="' + escapeHtml(dv.source) + '">REF</span>';
            const formula = dv.formula
                ? '<div class="cd-derived-formula">' + escapeHtml(dv.formula) + '</div>'
                : '';
            const locationTag = location
                ? '<div class="cd-derived-location">in: ' + escapeHtml(location) + '</div>'
                : '';
            return '<div class="cd-derived-row">' +
                '<div class="label">' +
                    '<div class="cd-derived-name">' + escapeHtml(r[0]) + ' ' + flag + '</div>' +
                    formula +
                    locationTag +
                '</div>' +
                '<div class="value">' + dv.value.toLocaleString() + ' ' + dv.unit + '</div>' +
                '</div>';
        };

        const html = sections.map(s =>
            '<div class="cd-derived-section-title">' + escapeHtml(s.title) + '</div>' +
            s.rows.map(renderRow).join('')
        ).join('');
        $('derivedTable').innerHTML = html;
    }

    function markDirty() {
        if (State.currentId !== null && !State.isDirty) {
            State.isDirty = true;
            setStatus('dirty');
        }
    }

    async function save() {
        const payload = readForm();
        const message = State.currentId ? 'Updating design' : 'Saving design';
        const r = await withLoader(message, () => State.currentId
            ? Api.update(State.currentId, payload)
            : Api.create(payload));

        if (!r || !r.success) {
            const msgs = r && (r.validationErrors || (r.error ? [r.error] : ['Unknown error.']));
            showFormErrors(msgs);
            Toast.err('Save failed.');
            return;
        }
        showFormErrors(null);
        State.currentId = r.data.id;
        State.isDirty = false;
        setStatus('saved');
        setTitle(r.data.name);
        $('btnDelete').disabled = false;
        $('btnDownloadDxf').disabled = false;
        updateDwgNumber();
        await refreshList();
        Toast.ok('Design saved.');
    }

    async function remove() {
        if (!State.currentId) return;
        if (!confirm('Delete this design? This cannot be undone.')) return;
        const r = await withLoader('Deleting design', () => Api.remove(State.currentId));
        if (!r || !r.success) { Toast.err('Delete failed.'); return; }
        State.currentId = null;
        Toast.ok('Design deleted.');
        await refreshList();
        if (State.designs.length) {
            await loadDesign(State.designs[0].id);
        } else {
            newDesign();
        }
    }

    function downloadSvg() {
        const svg = $('svgContainer').querySelector('svg');
        if (!svg) return;
        const data = new XMLSerializer().serializeToString(svg);
        const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n', data], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileNameBase() + '.svg';
        a.click();
        URL.revokeObjectURL(url);
    }

    function downloadDxf() {
        if (!State.currentId) return;
        window.location.href = '/api/designs/' + State.currentId + '/dxf';
    }

    function fileNameBase() {
        const name = $('fName').value.trim() || 'Crane';
        return name.replace(/[^A-Za-z0-9_-]+/g, '_');
    }

    const View = {
        origW: 0,
        origH: 0,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        minScale: 0.3,
        maxScale: 8,
        dragActive: false,
        dragStartX: 0,
        dragStartY: 0
    };

    function initView() {
        const svg = $('svgContainer').querySelector('svg');
        if (!svg || !svg.viewBox || !svg.viewBox.baseVal) return;
        const vb = svg.viewBox.baseVal;
        View.origW = vb.width;
        View.origH = vb.height;
        fitView();
    }

    function applyViewBox() {
        const svg = $('svgContainer').querySelector('svg');
        if (!svg) return;
        svg.setAttribute('viewBox', View.x + ' ' + View.y + ' ' + View.w + ' ' + View.h);
        const scale = View.origW / View.w;
        $('zoomLabel').textContent = Math.round(scale * 100) + '%';
    }

    function fitView() {
        if (!View.origW) return;
        const viewport = $('drawingViewport');
        const vpRect = viewport.getBoundingClientRect();
        if (!vpRect.width || !vpRect.height) return;

        const contentAspect = View.origW / View.origH;
        const viewportAspect = vpRect.width / vpRect.height;
        const padFactor = 1.06;

        if (viewportAspect > contentAspect) {
            View.h = View.origH * padFactor;
            View.w = View.h * viewportAspect;
        } else {
            View.w = View.origW * padFactor;
            View.h = View.w / viewportAspect;
        }

        View.x = (View.origW - View.w) / 2;
        View.y = (View.origH - View.h) / 2;
        applyViewBox();
    }

    function clampZoomViewBox() {
        const scale = View.origW / View.w;
        if (scale < View.minScale) {
            const factor = View.minScale / scale;
            const cx = View.x + View.w / 2;
            const cy = View.y + View.h / 2;
            View.w /= factor;
            View.h /= factor;
            View.x = cx - View.w / 2;
            View.y = cy - View.h / 2;
        } else if (scale > View.maxScale) {
            const factor = scale / View.maxScale;
            const cx = View.x + View.w / 2;
            const cy = View.y + View.h / 2;
            View.w *= factor;
            View.h *= factor;
            View.x = cx - View.w / 2;
            View.y = cy - View.h / 2;
        }
    }

    function zoomAtPoint(clientX, clientY, factor) {
        const svg = $('svgContainer').querySelector('svg');
        if (!svg) return;
        const rect = svg.getBoundingClientRect();
        const relX = (clientX - rect.left) / rect.width;
        const relY = (clientY - rect.top) / rect.height;
        const pointX = View.x + View.w * relX;
        const pointY = View.y + View.h * relY;
        View.w /= factor;
        View.h /= factor;
        View.x = pointX - View.w * relX;
        View.y = pointY - View.h * relY;
        clampZoomViewBox();
        applyViewBox();
    }

    function zoomAtCenter(factor) {
        const viewport = $('drawingViewport');
        const rect = viewport.getBoundingClientRect();
        zoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
    }

    function panBy(dxPixels, dyPixels) {
        const svg = $('svgContainer').querySelector('svg');
        if (!svg) return;
        const rect = svg.getBoundingClientRect();
        if (!rect.width) return;
        const vbPerPx = View.w / rect.width;
        View.x -= dxPixels * vbPerPx;
        View.y -= dyPixels * vbPerPx;
        applyViewBox();
    }

    function zoomIn() { zoomAtCenter(1.25); }
    function zoomOut() { zoomAtCenter(1 / 1.25); }
    function zoomFit() { fitView(); }

    function applyZoom() { fitView(); }

    let shouldFitNextRender = true;

    function renderSvg(g, designName) {
        const builder = new DrawingBuilder(g, designName, State.options);
        $('svgContainer').innerHTML = builder.build();
        requestAnimationFrame(() => {
            const svg = $('svgContainer').querySelector('svg');
            if (!svg || !svg.viewBox || !svg.viewBox.baseVal) return;
            const vb = svg.viewBox.baseVal;
            View.origW = vb.width;
            View.origH = vb.height;
            if (shouldFitNextRender) {
                fitView();
                shouldFitNextRender = false;
            } else {
                applyViewBox();
            }
        });
    }

    class DrawingBuilder {
        constructor(g, name, options) {
            this.g = g;
            this.name = name;
            this.options = options;

            this.span = g.spanMillimeters;
            this.lift = g.liftingHeightMillimeters;
            this.capacity = g.capacityTons;
            this.hookL = g.hookApproachLeftMillimeters;
            this.hookR = g.hookApproachRightMillimeters;
            this.fem = g.femHoistGroup;

            this.girderDepth = Math.round(g.girderDepth.value);
            this.girderWidth = Math.round(g.girderWidth.value);
            this.flange = Math.round(g.flangeThickness.value);
            this.web = Math.round(g.webThickness.value);
            this.trolleyW = Math.round(g.trolleyWidth.value);
            this.trolleyH = Math.round(g.trolleyHeight.value);
            this.trolleyWheel = Math.round(g.trolleyWheelDiameter.value) / 2;
            this.hoistW = Math.round(g.hoistWidth.value);
            this.hoistH = Math.round(g.hoistHeight.value);
            this.hookSize = Math.round(g.hookBlockSize.value);
            this.endTruckL = Math.round(g.endTruckLength.value);
            this.endTruckH = Math.round(g.endTruckHeight.value);
            this.bridgeW = Math.round(g.bridgeWidth.value);
            this.wall = Math.round(g.wallClearance.value);
            this.railExt = Math.round(g.railExtension.value);
            this.wheelLoad = Math.round(g.wheelLoadKn.value * 10) / 10;
            this.craneWeight = Math.round(g.craneWeightTons.value * 10) / 10;
            this.trolleyWeight = Math.round(g.trolleyWeightTons.value * 10) / 10;

            this.ink = '#141922';
            this.dim = '#1a3d6b';
            this.red = '#c0392b';
            this.steel = '#f4f6f9';
            this.flangeFill = '#d9dde3';

            this.sw = { heavy: 24, medium: 14, light: 9, dim: 12, ext: 7, hidden: 9 };
            this.font = { dim: 300, label: 400, viewTitle: 550, header: 720 };

            this.columnWidth = 650;
            this.gap = 3500;

            this.computeLayout();
        }

        computeLayout() {
            const vDimPad = 3500;
            const frontContentW = this.span + 2 * (this.wall + this.columnWidth);
            const frontContentH = this.railExt + this.girderDepth + 500 + this.lift;
            this.frontW = frontContentW + 2500 + 4500;
            this.frontH = frontContentH + vDimPad + 2500;

            const endContentW = this.bridgeW + 1500;
            this.endW = Math.max(endContentW + 5500, 11000);
            this.endH = Math.round(this.frontH * 0.38);

            const planContentW = this.span + 2 * this.endTruckL;
            const planContentH = this.bridgeW + 2 * this.endTruckH;
            this.planW = planContentW + 2500 + 2500;
            this.planH = planContentH + 2500 + 2500;

            const smallGap = 1800;
            this.techH = this.frontH - this.endH - smallGap;
            this.detailH = this.planH;
            this.detailW = this.endW;
            this.smallGap = smallGap;

            const outerPad = 3500;
            const frameInset = 1200;
            const titleH = this.options.showTitleBlock ? 4500 : 0;
            const titleGap = this.options.showTitleBlock ? this.gap : 0;

            this.layout = {
                front: { x: outerPad, y: outerPad, w: this.frontW, h: this.frontH },
                end: { x: outerPad + this.frontW + this.gap, y: outerPad, w: this.endW, h: this.endH },
                tech: { x: outerPad + this.frontW + this.gap, y: outerPad + this.endH + smallGap, w: this.endW, h: this.techH },
                plan: { x: outerPad, y: outerPad + this.frontH + this.gap, w: this.planW, h: this.planH },
                detail: { x: outerPad + this.frontW + this.gap, y: outerPad + this.frontH + this.gap, w: this.detailW, h: this.detailH }
            };

            this.titleBlock = {
                x: outerPad,
                y: outerPad + this.frontH + this.gap + this.planH + titleGap,
                w: this.frontW + this.gap + this.endW,
                h: titleH
            };

            this.totalW = outerPad + this.frontW + this.gap + this.endW + outerPad;
            this.totalH = outerPad + this.frontH + this.gap + this.planH + titleGap + titleH + outerPad;

            this.frameBorder = {
                x: frameInset,
                y: frameInset,
                w: this.totalW - 2 * frameInset,
                h: this.totalH - 2 * frameInset
            };
        }

        build() {
            const parts = [];
            parts.push(this.header());
            parts.push(this.defs());
            if (this.options.showGrid) parts.push(this.grid());
            parts.push(this.drawingFrame());
            parts.push(this.viewFrame(this.layout.front, 'FRONT ELEVATION'));
            parts.push(this.buildFrontView(this.layout.front));
            parts.push(this.viewFrame(this.layout.end, 'END VIEW'));
            parts.push(this.buildEndView(this.layout.end));
            parts.push(this.viewFrame(this.layout.tech, 'TECHNICAL DATA'));
            parts.push(this.buildTechData(this.layout.tech));
            parts.push(this.viewFrame(this.layout.plan, 'PLAN VIEW'));
            parts.push(this.buildPlanView(this.layout.plan));
            parts.push(this.viewFrame(this.layout.detail, 'DETAIL Z (RAIL)'));
            parts.push(this.buildDetailZ(this.layout.detail));
            if (this.options.showTitleBlock) parts.push(this.buildTitleBlock());
            parts.push('</svg>');
            return parts.join('');
        }

        drawingFrame() {
            const f = this.frameBorder;
            let s = '';
            s += `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.heavy * 1.3}"/>`;
            s += `<rect x="${f.x + 400}" y="${f.y + 400}" width="${f.w - 800}" height="${f.h - 800}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;

            const cols = 6;
            const rows = 8;
            const alpha = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
            const stepX = f.w / cols;
            const stepY = f.h / rows;

            for (let i = 1; i < cols; i++) {
                const x = f.x + i * stepX;
                s += `<line x1="${x}" y1="${f.y}" x2="${x}" y2="${f.y + 400}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
                s += `<line x1="${x}" y1="${f.y + f.h - 400}" x2="${x}" y2="${f.y + f.h}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            }
            for (let i = 0; i < cols; i++) {
                const x = f.x + i * stepX + stepX / 2;
                s += `<text x="${x}" y="${f.y + 260}" text-anchor="middle" font-size="${this.font.dim}" font-family="'Segoe UI'" fill="${this.ink}" font-weight="600">${i + 1}</text>`;
                s += `<text x="${x}" y="${f.y + f.h - 120}" text-anchor="middle" font-size="${this.font.dim}" font-family="'Segoe UI'" fill="${this.ink}" font-weight="600">${i + 1}</text>`;
            }

            for (let i = 1; i < rows; i++) {
                const y = f.y + i * stepY;
                s += `<line x1="${f.x}" y1="${y}" x2="${f.x + 400}" y2="${y}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
                s += `<line x1="${f.x + f.w - 400}" y1="${y}" x2="${f.x + f.w}" y2="${y}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            }
            for (let i = 0; i < rows; i++) {
                const y = f.y + i * stepY + stepY / 2;
                s += `<text x="${f.x + 200}" y="${y + this.font.dim * 0.35}" text-anchor="middle" font-size="${this.font.dim}" font-family="'Segoe UI'" fill="${this.ink}" font-weight="600">${alpha[i]}</text>`;
                s += `<text x="${f.x + f.w - 200}" y="${y + this.font.dim * 0.35}" text-anchor="middle" font-size="${this.font.dim}" font-family="'Segoe UI'" fill="${this.ink}" font-weight="600">${alpha[i]}</text>`;
            }

            return s;
        }

        buildTechData(box) {
            const marginTop = 1700;
            const marginSide = 500;
            const x = box.x + marginSide;
            const startY = box.y + marginTop;

            const rows = [
                ['LOAD', this.capacity + ' t'],
                ['SPAN', (this.span / 1000).toLocaleString() + ' m'],
                ['LIFTING HEIGHT', (this.lift / 1000).toLocaleString() + ' m'],
                ['HOISTING SPEED', '6 / 1 m/min (est.)'],
                ['TRAVELLING SPEED', '0-32 m/min (est.)'],
                ['WEIGHT OF TROLLEY', this.trolleyWeight + ' t (est.)'],
                ['WEIGHT OF CRANE', this.craneWeight + ' t (est.)'],
                ['POWER SUPPLY', '380 V / 50 Hz'],
                ['HOIST GROUP (FEM)', this.fem],
                ['WHEEL LOAD MAX', this.wheelLoad + ' kN (est.)'],
                ['STANDARD', 'ISO / FEM']
            ];

            const availH = box.h - marginTop - 800;
            const rowH = Math.max(600, availH / rows.length);
            const fontSize = Math.min(rowH * 0.42, this.font.dim * 0.9);

            let s = '';
            for (let i = 0; i < rows.length; i++) {
                const rowY = startY + i * rowH;
                const textBaseline = rowY + rowH * 0.7;
                s += `<text x="${x}" y="${textBaseline}" font-size="${fontSize}" font-family="Consolas,monospace" fill="${this.ink}" font-weight="600">${escapeHtml(rows[i][0])}</text>`;
                const labelEstWidth = fontSize * 0.55 * rows[i][0].length;
                const valueEstWidth = fontSize * 0.55 * rows[i][1].length;
                const dotStart = x + labelEstWidth + 250;
                const dotEnd = box.x + box.w - marginSide - valueEstWidth - 250;
                if (dotEnd > dotStart + 200) {
                    s += `<line x1="${dotStart}" y1="${textBaseline - fontSize * 0.25}" x2="${dotEnd}" y2="${textBaseline - fontSize * 0.25}" stroke="${this.ink}" stroke-width="${this.sw.light}" stroke-dasharray="40,70" opacity="0.4"/>`;
                }
                s += `<text x="${box.x + box.w - marginSide}" y="${textBaseline}" text-anchor="end" font-size="${fontSize}" font-family="Consolas,monospace" fill="${this.ink}">${escapeHtml(rows[i][1])}</text>`;
            }
            return s;
        }

        femPeriod() {
            const map = { M4: 'Light duty', M5: 'Standard', M6: 'Heavy duty', M7: 'Severe duty' };
            return map[this.fem] || 'Standard';
        }

        header() {
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.totalW} ${this.totalH}" preserveAspectRatio="xMidYMid meet" style="display:block;">`;
        }

        defs() {
            return `<defs>
                <marker id="arr" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="strokeWidth">
                    <path d="M0,0 L12,6 L0,12 L3,6 Z" fill="${this.dim}"/>
                </marker>
                <pattern id="gridPattern" width="500" height="500" patternUnits="userSpaceOnUse">
                    <path d="M 500 0 L 0 0 0 500" fill="none" stroke="#dde3eb" stroke-width="6"/>
                </pattern>
                <pattern id="steelHatch" width="200" height="200" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="200" height="200" fill="#fff"/>
                    <line x1="0" y1="0" x2="0" y2="200" stroke="${this.ink}" stroke-width="12"/>
                </pattern>
                <pattern id="concreteWall" width="800" height="400" patternUnits="userSpaceOnUse">
                    <rect width="800" height="400" fill="#efe9d9"/>
                    <circle cx="80" cy="60" r="18" fill="#c9bb95" opacity="0.7"/>
                    <circle cx="240" cy="140" r="26" fill="#c9bb95" opacity="0.6"/>
                    <circle cx="420" cy="80" r="20" fill="#d4c5a0" opacity="0.65"/>
                    <circle cx="580" cy="200" r="30" fill="#c9bb95" opacity="0.6"/>
                    <circle cx="120" cy="280" r="24" fill="#d4c5a0" opacity="0.65"/>
                    <circle cx="340" cy="320" r="18" fill="#c9bb95" opacity="0.7"/>
                    <circle cx="500" cy="350" r="22" fill="#c9bb95" opacity="0.55"/>
                    <circle cx="700" cy="120" r="24" fill="#d4c5a0" opacity="0.6"/>
                    <circle cx="700" cy="310" r="16" fill="#c9bb95" opacity="0.7"/>
                    <circle cx="40" cy="200" r="16" fill="#d4c5a0" opacity="0.65"/>
                </pattern>
                <pattern id="concreteFloor" width="300" height="300" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="300" height="300" fill="transparent"/>
                    <line x1="0" y1="0" x2="0" y2="300" stroke="#888" stroke-width="14"/>
                </pattern>
            </defs>`;
        }

        grid() {
            return `<rect x="0" y="0" width="${this.totalW}" height="${this.totalH}" fill="url(#gridPattern)"/>`;
        }

        viewFrame(box, label) {
            const pad = 1200;
            return `<g>
                <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.55"/>
                <text x="${box.x + pad / 2}" y="${box.y + pad / 2 + this.font.viewTitle * 0.35}" font-size="${this.font.viewTitle}" font-family="'Segoe UI'" font-weight="700" fill="${this.ink}">${label}</text>
            </g>`;
        }

        buildFrontView(box) {
            const marginTop = 3500;
            const marginBottom = 2500;
            const marginLeft = 2500;
            const marginRight = 4500;

            const colTopY = box.y + marginTop;
            const girderTopY = colTopY + this.railExt;
            const girderBotY = girderTopY + this.girderDepth;
            const hookMaxTopY = girderBotY + 500;
            const floorY = hookMaxTopY + this.lift;

            const leftRailX = box.x + marginLeft + this.wall + this.columnWidth;
            const rightRailX = leftRailX + this.span;
            const centerX = (leftRailX + rightRailX) / 2;

            const leftWallX = leftRailX - this.wall - this.columnWidth;
            const rightWallX = rightRailX + this.wall;

            const hookPos = 0.55;
            const hookBlockH = this.hookSize * 0.4;
            const hookTopY = hookMaxTopY + hookPos * (this.lift - this.hookSize - 500);
            const hookBlockBotY = hookTopY + hookBlockH;

            let s = '';
            s += this.frontFloor(leftWallX - 1500, rightWallX + this.columnWidth + 1500, floorY);
            s += this.frontColumn(leftWallX, colTopY, floorY - colTopY);
            s += this.frontColumn(rightWallX, colTopY, floorY - colTopY);
            s += this.frontCorbel(leftWallX + this.columnWidth, leftRailX, colTopY);
            s += this.frontCorbel(rightWallX, rightRailX, colTopY, true);
            s += this.frontEndStop(leftRailX, colTopY);
            s += this.frontEndStop(rightRailX, colTopY);
            s += this.frontGirder(leftRailX, girderTopY, this.span, this.girderDepth);
            s += this.frontTrolley(centerX, girderTopY);
            s += this.frontRopesAndHook(centerX, girderBotY, hookTopY, hookBlockBotY);
            s += this.frontCenterLine(centerX, colTopY, floorY);
            s += this.frontLoadTag(centerX, hookTopY);
            if (this.options.showDimensions) {
                s += this.frontDims(leftRailX, rightRailX, leftWallX, rightWallX, colTopY, girderTopY, girderBotY, hookBlockBotY, floorY);
                s += this.dimH(centerX - this.hookSize / 2, centerX + this.hookSize / 2, hookBlockBotY + 400, this.hookSize + '', 'below');
            }
            s += this.frontFloorMark(leftRailX, floorY);
            return s;
        }

        frontFloor(x1, x2, y) {
            let s = `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="900" fill="url(#concreteFloor)" stroke="none"/>`;
            s += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${this.ink}" stroke-width="${this.sw.heavy}"/>`;
            return s;
        }

        frontColumn(x, topY, h) {
            let s = `<rect x="${x}" y="${topY}" width="${this.columnWidth}" height="${h}" fill="url(#concreteWall)" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<line x1="${x + 60}" y1="${topY}" x2="${x + 60}" y2="${topY + h}" stroke="#8a7a52" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            s += `<line x1="${x + this.columnWidth - 60}" y1="${topY}" x2="${x + this.columnWidth - 60}" y2="${topY + h}" stroke="#8a7a52" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            return s;
        }

        frontCorbel(xWallInner, xRail, topY, mirror) {
            const dropY = topY + 1600;
            const railBeamH = 350;
            let s = '';

            const d = mirror
                ? `M ${xWallInner} ${topY}
                   L ${xRail - 250} ${topY}
                   L ${xRail - 250} ${topY + railBeamH * 0.8}
                   L ${xWallInner + 100} ${dropY}
                   L ${xWallInner} ${dropY - 400}
                   Z`
                : `M ${xWallInner} ${topY}
                   L ${xRail + 250} ${topY}
                   L ${xRail + 250} ${topY + railBeamH * 0.8}
                   L ${xWallInner - 100} ${dropY}
                   L ${xWallInner} ${dropY - 400}
                   Z`;
            s += `<path d="${d}" fill="#e5d9ad" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;

            const ridgeStart = mirror ? xWallInner + 150 : xWallInner - 150;
            const ridgeEnd = mirror ? xRail - 300 : xRail + 300;
            s += `<line x1="${ridgeStart}" y1="${topY + 250}" x2="${ridgeEnd}" y2="${topY + 250}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.6"/>`;

            const railX1 = mirror ? xWallInner : xRail - 250;
            const railX2 = mirror ? xRail + 250 : xWallInner;
            const left = Math.min(railX1, railX2);
            const right = Math.max(railX1, railX2);
            s += `<rect x="${left}" y="${topY - railBeamH}" width="${right - left}" height="${railBeamH}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<line x1="${left}" y1="${topY - railBeamH + 60}" x2="${right}" y2="${topY - railBeamH + 60}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            s += `<line x1="${left}" y1="${topY - 60}" x2="${right}" y2="${topY - 60}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;

            return s;
        }

        frontEndStop(x, topY) {
            const w = 500;
            const h = 650;
            const topEdge = topY - 350;
            let s = '';
            s += `<rect x="${x - w / 2}" y="${topEdge}" width="${w}" height="${h}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${x - w / 2 + 80}" y="${topEdge + 80}" width="${w - 160}" height="${h - 160}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            s += `<line x1="${x - w / 2 + 80}" y1="${topEdge + 80}" x2="${x + w / 2 - 80}" y2="${topEdge + h - 80}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<line x1="${x + w / 2 - 80}" y1="${topEdge + 80}" x2="${x - w / 2 + 80}" y2="${topEdge + h - 80}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<rect x="${x - 60}" y="${topEdge + h - 20}" width="120" height="100" fill="${this.ink}"/>`;
            return s;
        }

        frontGirder(x, y, w, h) {
            const f = this.flange;
            let s = '';
            s += `<rect x="${x}" y="${y}" width="${w}" height="${f}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${x}" y="${y + h - f}" width="${w}" height="${f}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${x}" y="${y + f}" width="${w}" height="${h - 2 * f}" fill="${this.steel}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            const stiff = Math.max(4, Math.floor(w / 2500));
            for (let i = 1; i < stiff; i++) {
                const xs = x + (w * i) / stiff;
                s += `<line x1="${xs}" y1="${y + f + 40}" x2="${xs}" y2="${y + h - f - 40}" stroke="${this.ink}" stroke-width="${this.sw.light}" stroke-dasharray="80,50" opacity="0.5"/>`;
            }
            return s;
        }

        frontTrolley(cx, girderTopY) {
            const w = this.trolleyW;
            const h = this.trolleyH;
            const wheelR = this.trolleyWheel;
            const bodyTopY = girderTopY - h - wheelR;
            const motorW = this.hoistW * 0.6;
            const motorH = this.hoistH * 0.95;
            let s = '';

            s += `<circle cx="${cx - w / 2 + 400}" cy="${girderTopY}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${cx - w / 2 + 400}" cy="${girderTopY}" r="${wheelR * 0.45}" fill="${this.ink}"/>`;
            s += `<circle cx="${cx - w / 2 + 400}" cy="${girderTopY}" r="${wheelR * 0.18}" fill="#fff"/>`;
            s += `<circle cx="${cx + w / 2 - 400}" cy="${girderTopY}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${cx + w / 2 - 400}" cy="${girderTopY}" r="${wheelR * 0.45}" fill="${this.ink}"/>`;
            s += `<circle cx="${cx + w / 2 - 400}" cy="${girderTopY}" r="${wheelR * 0.18}" fill="#fff"/>`;

            s += `<rect x="${cx - w / 2}" y="${bodyTopY}" width="${w}" height="${h}" fill="${this.steel}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${cx - w / 2 + 120}" y="${bodyTopY + 120}" width="${w - 240}" height="${h - 240}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.4"/>`;

            const bracePts = 4;
            for (let i = 1; i < bracePts; i++) {
                const bx = cx - w / 2 + (w * i) / bracePts;
                s += `<line x1="${bx}" y1="${bodyTopY + 100}" x2="${bx}" y2="${bodyTopY + h - 100}" stroke="${this.ink}" stroke-width="${this.sw.light}" stroke-dasharray="60,40" opacity="0.4"/>`;
            }

            const motorX = cx - motorW / 2 - w * 0.15;
            s += `<rect x="${motorX}" y="${bodyTopY - motorH}" width="${motorW}" height="${motorH}" fill="#dde3ea" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${motorX + motorW * 0.15}" y="${bodyTopY - motorH + motorH * 0.2}" width="${motorW * 0.7}" height="${motorH * 0.6}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            s += `<circle cx="${motorX + motorW * 0.5}" cy="${bodyTopY - motorH * 0.3}" r="${motorH * 0.14}" fill="#8f99a5" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            for (let i = 0; i < 4; i++) {
                const fy = bodyTopY - motorH + 150 + i * (motorH / 5);
                s += `<line x1="${motorX + 60}" y1="${fy}" x2="${motorX + motorW - 60}" y2="${fy}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.35"/>`;
            }

            const gearX = cx + w * 0.1;
            const gearW = this.hoistW * 0.35;
            const gearH = motorH * 0.75;
            s += `<rect x="${gearX}" y="${bodyTopY - gearH}" width="${gearW}" height="${gearH}" fill="#c6cfd9" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${gearX + gearW / 2}" cy="${bodyTopY - gearH / 2}" r="${gearH * 0.3}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<circle cx="${gearX + gearW / 2}" cy="${bodyTopY - gearH / 2}" r="${gearH * 0.08}" fill="${this.ink}"/>`;

            const drumY = bodyTopY + h * 0.55;
            const drumR = this.hoistH * 0.45;
            s += `<circle cx="${cx}" cy="${drumY}" r="${drumR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${cx}" cy="${drumY}" r="${drumR * 0.7}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.55"/>`;
            s += `<circle cx="${cx}" cy="${drumY}" r="${drumR * 0.35}" fill="#eee" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<circle cx="${cx}" cy="${drumY}" r="110" fill="${this.ink}"/>`;

            for (let i = 1; i < 8; i++) {
                const angle = (i / 8) * Math.PI * 2;
                const x1 = cx + Math.cos(angle) * (drumR * 0.72);
                const y1 = drumY + Math.sin(angle) * (drumR * 0.72);
                const x2 = cx + Math.cos(angle) * drumR;
                const y2 = drumY + Math.sin(angle) * drumR;
                s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.6"/>`;
            }
            return s;
        }

        frontRopesAndHook(cx, girderBotY, hookTopY, hookBlockBotY) {
            const sz = this.hookSize;
            const blockH = sz * 0.5;
            const blockW = sz;
            let s = '';

            const ropeOffsets = [-260, -140, 140, 260];
            for (const off of ropeOffsets) {
                s += `<line x1="${cx + off}" y1="${girderBotY}" x2="${cx + off}" y2="${hookTopY + 30}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            }

            s += `<rect x="${cx - blockW / 2}" y="${hookTopY}" width="${blockW}" height="${blockH}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.medium}" rx="20"/>`;
            s += `<rect x="${cx - blockW / 2 + 60}" y="${hookTopY + 60}" width="${blockW - 120}" height="${blockH - 120}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.7"/>`;

            const sheaveY = hookTopY + blockH * 0.5;
            s += `<circle cx="${cx - blockW * 0.22}" cy="${sheaveY}" r="${sz * 0.16}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<circle cx="${cx - blockW * 0.22}" cy="${sheaveY}" r="${sz * 0.05}" fill="${this.ink}"/>`;
            s += `<circle cx="${cx + blockW * 0.22}" cy="${sheaveY}" r="${sz * 0.16}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<circle cx="${cx + blockW * 0.22}" cy="${sheaveY}" r="${sz * 0.05}" fill="${this.ink}"/>`;

            const pinY = hookBlockBotY - 60;
            s += `<circle cx="${cx}" cy="${pinY}" r="${sz * 0.09}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${cx}" cy="${pinY}" r="${sz * 0.03}" fill="${this.ink}"/>`;

            const neckW = sz * 0.22;
            const neckTop = hookBlockBotY - sz * 0.05;
            const neckBot = hookBlockBotY + sz * 0.35;
            s += `<path d="M ${cx - neckW / 2} ${neckTop} L ${cx - neckW / 2} ${neckBot} L ${cx + neckW / 2} ${neckBot} L ${cx + neckW / 2} ${neckTop} Z" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;

            const bowlR = sz * 0.42;
            const bowlCX = cx - sz * 0.05;
            const bowlCY = neckBot + bowlR * 0.65;
            const tipX = cx + sz * 0.26;
            const tipY = neckBot + sz * 0.4;
            const d = `M ${cx - neckW / 2} ${neckBot}
                       L ${cx - bowlR * 0.9} ${neckBot + bowlR * 0.1}
                       A ${bowlR} ${bowlR * 0.95} 0 1 0 ${cx + bowlR * 0.5} ${neckBot + bowlR * 1.2}
                       L ${tipX} ${tipY}
                       L ${tipX + 90} ${tipY - 30}
                       L ${tipX + 140} ${tipY + sz * 0.1}
                       L ${cx + bowlR * 0.6} ${neckBot + bowlR * 1.35}
                       A ${bowlR * 1.15} ${bowlR * 1.15} 0 1 1 ${cx - bowlR * 1.05} ${neckBot}
                       L ${cx + neckW / 2} ${neckBot} Z`;
            s += `<path d="${d}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}" stroke-linejoin="round"/>`;

            s += `<line x1="${cx - neckW / 2}" y1="${neckBot}" x2="${tipX + 80}" y2="${tipY + 60}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.7"/>`;

            return s;
        }

        frontCenterLine(cx, topY, floorY) {
            return `<line x1="${cx}" y1="${topY - 800}" x2="${cx}" y2="${floorY + 400}" stroke="${this.red}" stroke-width="${this.sw.medium}" stroke-dasharray="240,60,20,60" opacity="0.85"/>`;
        }

        frontLoadTag(cx, hookTopY) {
            const sz = this.hookSize;
            const tagX = cx + sz * 1.1;
            const tagY = hookTopY + sz * 0.2;
            return `<g>
                <line x1="${cx + sz * 0.5}" y1="${tagY}" x2="${tagX}" y2="${tagY}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>
                <text x="${tagX + 80}" y="${tagY + 100}" font-size="${this.font.label}" font-family="'Segoe UI'" font-weight="700" fill="${this.ink}">${this.capacity} t</text>
            </g>`;
        }

        frontDims(leftRailX, rightRailX, leftWallX, rightWallX, colTopY, girderTopY, girderBotY, hookBlockBotY, floorY) {
            const parts = [];
            parts.push(this.dimH(leftRailX, rightRailX, colTopY - 1800, this.span.toLocaleString() + ' mm (SPAN)', 'above'));
            parts.push(this.dimH(leftWallX + this.columnWidth, leftRailX, colTopY - 900, 'Min ' + this.wall, 'above'));
            parts.push(this.dimH(rightRailX, rightWallX, colTopY - 900, 'Min ' + this.wall, 'above'));
            parts.push(this.dimV(hookBlockBotY, floorY, rightWallX + this.columnWidth + 1200, this.lift.toLocaleString() + ' mm (LIFT)', 'right'));
            parts.push(this.dimV(girderTopY, floorY, rightWallX + this.columnWidth + 3200, (floorY - girderTopY).toLocaleString(), 'right'));
            parts.push(this.dimH(leftRailX, leftRailX + this.hookL, floorY + 1200, 'Min ' + this.hookL, 'below'));
            parts.push(this.dimH(rightRailX - this.hookR, rightRailX, floorY + 1200, 'Min ' + this.hookR, 'below'));
            parts.push(this.dimV(girderTopY, girderBotY, leftWallX - 1500, this.girderDepth + '', 'left'));
            parts.push(this.dimV(colTopY, girderTopY, leftWallX - 1500, this.railExt + '', 'left'));
            return parts.join('');
        }

        frontFloorMark(x, y) {
            return `<text x="${x + 400}" y="${y - 200}" font-size="${this.font.dim}" font-family="Consolas,monospace" fill="#333">Floor +0</text>`;
        }

        buildEndView(box) {
            const marginTop = 2000;
            const marginBottom = 1300;
            const marginSide = 1500;

            const centerX = box.x + box.w / 2;
            const availW = box.w - 2 * marginSide;
            const availH = box.h - marginTop - marginBottom;

            const bridgeDrawW = Math.min(availW * 0.6, availH * 1.4);
            const half = bridgeDrawW / 2;
            const scale = bridgeDrawW / this.bridgeW;

            const motorH = availH * 0.17;
            const trolleyDrawH = availH * 0.14;
            const wheelDrawR = Math.min(availH * 0.055, bridgeDrawW * 0.05);
            const girderDrawH = availH * 0.15;
            const flange = girderDrawH * 0.25;
            const webW = girderDrawH * 0.18;
            const girderDrawW = Math.min(bridgeDrawW * 0.3, girderDrawH * 2.2);
            const trolleyDrawW = Math.min(bridgeDrawW * 0.6, girderDrawW * 2.4);
            const hookDrawSz = availH * 0.17;

            const topY = box.y + marginTop;
            const floorY = box.y + box.h - marginBottom;

            const motorTopY = topY;
            const trolleyY = motorTopY + motorH;
            const girderTopY = trolleyY + trolleyDrawH + wheelDrawR;
            const girderBotY = girderTopY + girderDrawH;
            const hookTopY = girderBotY + availH * 0.2;

            let s = '';

            s += `<line x1="${centerX - half - 1200}" y1="${floorY}" x2="${centerX + half + 1200}" y2="${floorY}" stroke="${this.ink}" stroke-width="${this.sw.heavy}"/>`;
            const hatchCount = 14;
            const hatchStep = (half * 2 + 2400) / hatchCount;
            for (let i = 0; i < hatchCount; i++) {
                const hx = centerX - half - 1200 + i * hatchStep;
                s += `<line x1="${hx}" y1="${floorY}" x2="${hx + 160}" y2="${floorY + 200}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            }

            const padW = 600;
            const padH = 240;
            s += `<rect x="${centerX - half - padW / 2}" y="${floorY - padH}" width="${padW}" height="${padH}" fill="${this.steel}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${centerX + half - padW / 2}" y="${floorY - padH}" width="${padW}" height="${padH}" fill="${this.steel}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;

            const girderHalf = girderDrawW / 2;
            s += `<rect x="${centerX - girderHalf}" y="${girderTopY}" width="${girderDrawW}" height="${flange}" fill="url(#steelHatch)" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${centerX - webW / 2}" y="${girderTopY + flange}" width="${webW}" height="${girderDrawH - 2 * flange}" fill="url(#steelHatch)" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${centerX - girderHalf}" y="${girderBotY - flange}" width="${girderDrawW}" height="${flange}" fill="url(#steelHatch)" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;

            const wheel1X = centerX - girderHalf + wheelDrawR * 0.9;
            const wheel2X = centerX + girderHalf - wheelDrawR * 0.9;
            s += `<circle cx="${wheel1X}" cy="${girderTopY}" r="${wheelDrawR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${wheel1X}" cy="${girderTopY}" r="${wheelDrawR * 0.42}" fill="${this.ink}"/>`;
            s += `<circle cx="${wheel1X}" cy="${girderTopY}" r="${wheelDrawR * 0.16}" fill="#fff"/>`;
            s += `<circle cx="${wheel2X}" cy="${girderTopY}" r="${wheelDrawR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${wheel2X}" cy="${girderTopY}" r="${wheelDrawR * 0.42}" fill="${this.ink}"/>`;
            s += `<circle cx="${wheel2X}" cy="${girderTopY}" r="${wheelDrawR * 0.16}" fill="#fff"/>`;

            const trolleyHalfW = trolleyDrawW / 2;
            s += `<rect x="${centerX - trolleyHalfW}" y="${trolleyY}" width="${trolleyDrawW}" height="${trolleyDrawH}" fill="${this.steel}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${centerX - trolleyHalfW + 150}" y="${trolleyY + 150}" width="${trolleyDrawW - 300}" height="${trolleyDrawH - 300}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.35"/>`;

            const motorW = trolleyDrawW * 0.45;
            const motorX = centerX - trolleyHalfW + trolleyDrawW * 0.1;
            s += `<rect x="${motorX}" y="${motorTopY}" width="${motorW}" height="${motorH}" fill="#dde3ea" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            for (let i = 0; i < 5; i++) {
                const fy = motorTopY + 80 + i * (motorH / 6);
                s += `<line x1="${motorX + 60}" y1="${fy}" x2="${motorX + motorW - 60}" y2="${fy}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.4"/>`;
            }
            s += `<circle cx="${motorX + motorW * 0.8}" cy="${motorTopY + motorH * 0.5}" r="${motorH * 0.2}" fill="#8f99a5" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;

            const gearX = centerX + trolleyDrawW * 0.12;
            const gearW = trolleyDrawW * 0.25;
            const gearH = motorH * 0.9;
            s += `<rect x="${gearX}" y="${motorTopY + motorH * 0.05}" width="${gearW}" height="${gearH}" fill="#c6cfd9" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${gearX + gearW / 2}" cy="${motorTopY + motorH * 0.05 + gearH / 2}" r="${gearH * 0.3}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<circle cx="${gearX + gearW / 2}" cy="${motorTopY + motorH * 0.05 + gearH / 2}" r="${gearH * 0.08}" fill="${this.ink}"/>`;

            const drumR = trolleyDrawH * 0.4;
            const drumY = trolleyY + trolleyDrawH * 0.55;
            s += `<circle cx="${centerX}" cy="${drumY}" r="${drumR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${centerX}" cy="${drumY}" r="${drumR * 0.7}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" stroke-dasharray="80,50" opacity="0.6"/>`;
            s += `<circle cx="${centerX}" cy="${drumY}" r="${drumR * 0.25}" fill="${this.ink}"/>`;

            const ropeOffset = 200;
            s += `<line x1="${centerX - ropeOffset}" y1="${girderBotY}" x2="${centerX - ropeOffset}" y2="${hookTopY}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<line x1="${centerX + ropeOffset}" y1="${girderBotY}" x2="${centerX + ropeOffset}" y2="${hookTopY}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;

            const blockH = hookDrawSz * 0.45;
            const blockW = hookDrawSz * 0.85;
            s += `<rect x="${centerX - blockW / 2}" y="${hookTopY}" width="${blockW}" height="${blockH}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.medium}" rx="25"/>`;
            s += `<circle cx="${centerX}" cy="${hookTopY + blockH * 0.5}" r="${blockW * 0.18}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<circle cx="${centerX}" cy="${hookTopY + blockH * 0.5}" r="${blockW * 0.06}" fill="${this.ink}"/>`;

            const hookBotY = hookTopY + blockH;
            const hookNeckW = hookDrawSz * 0.14;
            const hookShapeR = hookDrawSz * 0.32;
            const hookTipX = centerX + hookDrawSz * 0.3;
            const hookTipY = hookBotY + hookDrawSz * 0.45;
            const d = `M ${centerX - hookNeckW / 2} ${hookBotY}
                       L ${centerX - hookNeckW / 2} ${hookBotY + hookDrawSz * 0.2}
                       A ${hookShapeR} ${hookShapeR * 1.1} 0 1 0 ${hookTipX} ${hookTipY}
                       L ${hookTipX + 90} ${hookTipY - 40}
                       L ${hookTipX + 150} ${hookTipY + hookDrawSz * 0.08}
                       A ${hookShapeR * 1.15} ${hookShapeR * 1.1} 0 1 1 ${centerX - hookShapeR * 0.5} ${hookBotY + hookDrawSz * 0.1}
                       L ${centerX + hookNeckW / 2} ${hookBotY} Z`;
            s += `<path d="${d}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}" stroke-linejoin="round"/>`;

            s += `<line x1="${centerX}" y1="${topY - 400}" x2="${centerX}" y2="${floorY + 400}" stroke="${this.red}" stroke-width="${this.sw.medium}" stroke-dasharray="200,60,15,60" opacity="0.8"/>`;

            if (this.options.showDimensions) {
                s += this.dimH(centerX - half, centerX + half, topY - 1400, this.bridgeW.toLocaleString() + ' (BRIDGE)', 'above');
                s += this.dimH(centerX - trolleyHalfW, centerX + trolleyHalfW, trolleyY - 400, this.trolleyW + ' (TROLLEY W)', 'above');
                s += this.dimV(trolleyY, trolleyY + trolleyDrawH, centerX - trolleyHalfW - 400, this.trolleyH + '', 'left');
                s += this.dimV(girderTopY, girderBotY, centerX + girderHalf + 400, this.girderDepth + '', 'right');
                s += this.dimV(hookTopY, hookTopY + blockH, centerX + blockW / 2 + 400, this.hookSize + ' (HOOK)', 'right');
            }

            s += `<text x="${centerX + half + 600}" y="${girderBotY - 250}" font-size="${this.font.dim * 0.85}" font-family="'Segoe UI'" fill="#555" font-weight="600">CRANE END STOP</text>`;
            s += `<text x="${centerX + half + 600}" y="${girderBotY + 150}" font-size="${this.font.dim * 0.85}" font-family="'Segoe UI'" fill="#555">SUPPLIED BY CUSTOMER</text>`;

            return s;
        }

        buildPlanView(box) {
            const marginTop = 3500;
            const marginBottom = 2500;
            const marginLeft = 3000;
            const marginRight = 3000;

            const planTopY = box.y + marginTop;
            const spanX1 = box.x + marginLeft + this.endTruckL;
            const spanX2 = spanX1 + this.span;
            const centerX = (spanX1 + spanX2) / 2;
            const bridgeMid = planTopY + this.bridgeW / 2;
            const railExtendLeft = spanX1 - this.endTruckL / 2 - 800;
            const railExtendRight = spanX2 + this.endTruckL / 2 + 800;

            let s = '';

            const railThickness = 160;
            s += `<rect x="${railExtendLeft}" y="${planTopY - railThickness / 2}" width="${railExtendRight - railExtendLeft}" height="${railThickness}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<line x1="${railExtendLeft}" y1="${planTopY - 40}" x2="${railExtendRight}" y2="${planTopY - 40}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            s += `<line x1="${railExtendLeft}" y1="${planTopY + 40}" x2="${railExtendRight}" y2="${planTopY + 40}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;

            s += `<rect x="${railExtendLeft}" y="${planTopY + this.bridgeW - railThickness / 2}" width="${railExtendRight - railExtendLeft}" height="${railThickness}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;
            s += `<line x1="${railExtendLeft}" y1="${planTopY + this.bridgeW - 40}" x2="${railExtendRight}" y2="${planTopY + this.bridgeW - 40}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            s += `<line x1="${railExtendLeft}" y1="${planTopY + this.bridgeW + 40}" x2="${railExtendRight}" y2="${planTopY + this.bridgeW + 40}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;

            const handrailOffset = 320;
            s += `<line x1="${spanX1}" y1="${planTopY - handrailOffset}" x2="${spanX2}" y2="${planTopY - handrailOffset}" stroke="${this.ink}" stroke-width="${this.sw.light}" stroke-dasharray="180,80" opacity="0.55"/>`;
            s += `<line x1="${spanX1}" y1="${planTopY + this.bridgeW + handrailOffset}" x2="${spanX2}" y2="${planTopY + this.bridgeW + handrailOffset}" stroke="${this.ink}" stroke-width="${this.sw.light}" stroke-dasharray="180,80" opacity="0.55"/>`;
            const postCount = Math.max(6, Math.floor(this.span / 2000));
            for (let i = 0; i <= postCount; i++) {
                const px = spanX1 + (this.span * i) / postCount;
                s += `<line x1="${px}" y1="${planTopY - handrailOffset}" x2="${px}" y2="${planTopY - 100}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.45"/>`;
                s += `<line x1="${px}" y1="${planTopY + this.bridgeW + 100}" x2="${px}" y2="${planTopY + this.bridgeW + handrailOffset}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.45"/>`;
            }

            s += this.planEndTruckDetailed(spanX1, planTopY, 'left');
            s += this.planEndTruckDetailed(spanX1, planTopY + this.bridgeW, 'left');
            s += this.planEndTruckDetailed(spanX2, planTopY, 'right');
            s += this.planEndTruckDetailed(spanX2, planTopY + this.bridgeW, 'right');

            s += `<rect x="${spanX1}" y="${bridgeMid - this.girderWidth / 2}" width="${this.span}" height="${this.girderWidth}" fill="${this.flangeFill}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<line x1="${spanX1}" y1="${bridgeMid - this.girderWidth / 2 + 60}" x2="${spanX2}" y2="${bridgeMid - this.girderWidth / 2 + 60}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.4"/>`;
            s += `<line x1="${spanX1}" y1="${bridgeMid + this.girderWidth / 2 - 60}" x2="${spanX2}" y2="${bridgeMid + this.girderWidth / 2 - 60}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.4"/>`;
            s += `<line x1="${spanX1}" y1="${bridgeMid}" x2="${spanX2}" y2="${bridgeMid}" stroke="${this.ink}" stroke-width="${this.sw.light}" stroke-dasharray="180,100" opacity="0.55"/>`;

            const stiffCount = Math.max(4, Math.floor(this.span / 3000));
            for (let i = 1; i < stiffCount; i++) {
                const stx = spanX1 + (this.span * i) / stiffCount;
                s += `<line x1="${stx}" y1="${bridgeMid - this.girderWidth / 2}" x2="${stx}" y2="${bridgeMid + this.girderWidth / 2}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.3"/>`;
            }

            s += this.planTrolleyDetailed(centerX, bridgeMid);

            s += `<circle cx="${centerX}" cy="${bridgeMid}" r="320" fill="none" stroke="${this.red}" stroke-width="${this.sw.medium}"/>`;
            s += `<line x1="${centerX - 500}" y1="${bridgeMid}" x2="${centerX + 500}" y2="${bridgeMid}" stroke="${this.red}" stroke-width="${this.sw.light}"/>`;
            s += `<line x1="${centerX}" y1="${bridgeMid - 500}" x2="${centerX}" y2="${bridgeMid + 500}" stroke="${this.red}" stroke-width="${this.sw.light}"/>`;

            if (this.options.showDimensions) {
                s += this.dimH(railExtendLeft, railExtendRight, planTopY - 1800, (railExtendRight - railExtendLeft).toLocaleString(), 'above');
                s += this.dimV(planTopY, planTopY + this.bridgeW, railExtendLeft - 1800, this.bridgeW + ' (BRIDGE W)', 'left');
                s += this.dimH(spanX1, spanX2, planTopY - 900, this.span.toLocaleString() + ' (SPAN)', 'above');
                s += this.dimV(bridgeMid - this.girderWidth / 2, bridgeMid + this.girderWidth / 2, railExtendLeft - 3800, this.girderWidth + ' (GIRDER W)', 'left');
            }

            const noteX = spanX2 + this.endTruckL / 2 + 1100;
            s += `<text x="${noteX}" y="${planTopY - 400}" font-size="${this.font.dim}" font-family="'Segoe UI'" font-weight="700" fill="${this.red}">MAX WHEEL LOAD (DYNAMIC)</text>`;
            s += `<text x="${noteX}" y="${planTopY + 150}" font-size="${this.font.label}" font-family="Consolas,monospace" font-weight="700" fill="${this.red}">${this.wheelLoad} kN</text>`;
            s += `<text x="${noteX}" y="${planTopY + 450}" font-size="${this.font.dim * 0.8}" font-family="Consolas,monospace" fill="#555">FEM ${this.fem} impact factor applied</text>`;

            const feedX = spanX1 - 500;
            const feedY = planTopY + this.bridgeW + 1500;
            s += `<g>
                <circle cx="${feedX}" cy="${feedY}" r="200" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>
                <line x1="${feedX - 150}" y1="${feedY}" x2="${feedX + 150}" y2="${feedY}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>
                <line x1="${feedX}" y1="${feedY - 150}" x2="${feedX}" y2="${feedY + 150}" stroke="${this.ink}" stroke-width="${this.sw.light}"/>
                <text x="${feedX + 350}" y="${feedY - 100}" font-size="${this.font.dim * 0.85}" font-family="'Segoe UI'" fill="#444" font-weight="600">Feeding point</text>
                <text x="${feedX + 350}" y="${feedY + 250}" font-size="${this.font.dim * 0.8}" font-family="'Segoe UI'" fill="#666">Direction: user specified</text>
            </g>`;

            return s;
        }

        planEndTruckDetailed(x, y, side) {
            const l = this.endTruckL;
            const h = this.endTruckH;
            const wheelR = this.trolleyWheel * 0.8;
            const motorW = 1200;
            const motorH = h * 1.3;
            const motorOffset = side === 'left' ? -l / 2 - motorW : l / 2;
            let s = '';

            s += `<rect x="${x - l / 2}" y="${y - h / 2}" width="${l}" height="${h}" fill="${this.steel}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${x - l / 2 + 120}" y="${y - h / 2 + 120}" width="${l - 240}" height="${h - 240}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;

            s += `<circle cx="${x - l / 3}" cy="${y}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${x - l / 3}" cy="${y}" r="${wheelR * 0.4}" fill="${this.ink}"/>`;
            s += `<circle cx="${x - l / 3}" cy="${y}" r="${wheelR * 0.15}" fill="#fff"/>`;
            s += `<circle cx="${x + l / 3}" cy="${y}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${x + l / 3}" cy="${y}" r="${wheelR * 0.4}" fill="${this.ink}"/>`;
            s += `<circle cx="${x + l / 3}" cy="${y}" r="${wheelR * 0.15}" fill="#fff"/>`;

            s += `<rect x="${x + motorOffset}" y="${y - motorH / 2}" width="${motorW}" height="${motorH}" fill="#dde3ea" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            for (let i = 0; i < 4; i++) {
                const fy = y - motorH / 2 + 150 + i * (motorH / 5);
                s += `<line x1="${x + motorOffset + 60}" y1="${fy}" x2="${x + motorOffset + motorW - 60}" y2="${fy}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.4"/>`;
            }
            s += `<circle cx="${x + motorOffset + motorW / 2}" cy="${y}" r="${motorH * 0.2}" fill="#8f99a5" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;

            return s;
        }

        planTrolleyDetailed(cx, cy) {
            const trolleyPW = this.trolleyW;
            const trolleyPH = this.bridgeW - 500;
            const trolleyPX = cx - trolleyPW / 2;
            const trolleyPY = cy - trolleyPH / 2;
            const wheelR = this.trolleyWheel * 0.6;
            let s = '';

            s += `<rect x="${trolleyPX}" y="${trolleyPY}" width="${trolleyPW}" height="${trolleyPH}" fill="${this.steel}" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${trolleyPX + 120}" y="${trolleyPY + 120}" width="${trolleyPW - 240}" height="${trolleyPH - 240}" fill="none" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.4"/>`;

            const wheelOffsetY = trolleyPH * 0.15;
            s += `<circle cx="${trolleyPX + 400}" cy="${trolleyPY + wheelOffsetY}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${trolleyPX + 400}" cy="${trolleyPY + wheelOffsetY}" r="${wheelR * 0.35}" fill="${this.ink}"/>`;
            s += `<circle cx="${trolleyPX + trolleyPW - 400}" cy="${trolleyPY + wheelOffsetY}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${trolleyPX + trolleyPW - 400}" cy="${trolleyPY + wheelOffsetY}" r="${wheelR * 0.35}" fill="${this.ink}"/>`;
            s += `<circle cx="${trolleyPX + 400}" cy="${trolleyPY + trolleyPH - wheelOffsetY}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${trolleyPX + 400}" cy="${trolleyPY + trolleyPH - wheelOffsetY}" r="${wheelR * 0.35}" fill="${this.ink}"/>`;
            s += `<circle cx="${trolleyPX + trolleyPW - 400}" cy="${trolleyPY + trolleyPH - wheelOffsetY}" r="${wheelR}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${trolleyPX + trolleyPW - 400}" cy="${trolleyPY + trolleyPH - wheelOffsetY}" r="${wheelR * 0.35}" fill="${this.ink}"/>`;

            const drumW = this.hoistW * 0.7;
            const drumH = trolleyPH * 0.4;
            s += `<rect x="${cx - drumW / 2}" y="${cy - drumH / 2}" width="${drumW}" height="${drumH}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            for (let i = 1; i < 8; i++) {
                const lx = cx - drumW / 2 + (drumW * i) / 8;
                s += `<line x1="${lx}" y1="${cy - drumH / 2 + 40}" x2="${lx}" y2="${cy + drumH / 2 - 40}" stroke="${this.ink}" stroke-width="${this.sw.light}" opacity="0.5"/>`;
            }

            const motorW = this.hoistW * 0.25;
            const motorH = drumH * 0.9;
            s += `<rect x="${cx - drumW / 2 - motorW - 80}" y="${cy - motorH / 2}" width="${motorW}" height="${motorH}" fill="#dde3ea" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;

            const gearW = this.hoistW * 0.2;
            const gearH = drumH * 0.85;
            s += `<rect x="${cx + drumW / 2 + 80}" y="${cy - gearH / 2}" width="${gearW}" height="${gearH}" fill="#c6cfd9" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<circle cx="${cx + drumW / 2 + 80 + gearW / 2}" cy="${cy}" r="${gearH * 0.3}" fill="#fff" stroke="${this.ink}" stroke-width="${this.sw.light}"/>`;

            return s;
        }

        buildDetailZ(box) {
            const marginTop = 3500;
            const cx = box.x + box.w / 2;
            const availH = box.h - marginTop - 1500;
            const availW = box.w - 4500;

            const railH = Math.min(availH * 0.5, availW * 0.35);
            const railW = railH * 1.0;
            const headW = railW * 0.55;
            const headH = railH * 0.22;
            const footW = railW;
            const footH = railH * 0.22;
            const webH = railH - headH - footH;
            const webW = railW * 0.18;

            const topY = box.y + marginTop + 400;
            const botY = topY + railH;

            let s = '';
            s += `<rect x="${cx - headW / 2}" y="${topY}" width="${headW}" height="${headH}" fill="url(#steelHatch)" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${cx - webW / 2}" y="${topY + headH}" width="${webW}" height="${webH}" fill="url(#steelHatch)" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;
            s += `<rect x="${cx - footW / 2}" y="${botY - footH}" width="${footW}" height="${footH}" fill="url(#steelHatch)" stroke="${this.ink}" stroke-width="${this.sw.medium}"/>`;

            const noteY = botY + 800;
            s += `<text x="${cx}" y="${noteY}" text-anchor="middle" font-size="${this.font.dim}" font-family="Consolas,monospace" fill="${this.ink}" font-weight="700">Rail 50 x 30 mm (schematic)</text>`;
            s += `<text x="${cx}" y="${noteY + 450}" text-anchor="middle" font-size="${this.font.dim * 0.85}" font-family="'Segoe UI'" fill="#666">Fixed to top of end carriage beam</text>`;

            if (this.options.showDimensions) {
                s += this.dimH(cx - footW / 2, cx + footW / 2, botY + 200, '50', 'below');
                s += this.dimV(topY, botY, cx + footW / 2 + 800, '30', 'right');
            }

            return s;
        }

        dimH(x1, x2, y, text, side) {
            const extEndY = side === 'above' ? y + 450 : y - 450;
            const textY = side === 'above' ? y - 140 : y + 420;
            return `<g>
                <line x1="${x1}" y1="${extEndY}" x2="${x1}" y2="${y + (side === 'above' ? -80 : 80)}" stroke="${this.dim}" stroke-width="${this.sw.ext}"/>
                <line x1="${x2}" y1="${extEndY}" x2="${x2}" y2="${y + (side === 'above' ? -80 : 80)}" stroke="${this.dim}" stroke-width="${this.sw.ext}"/>
                <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${this.dim}" stroke-width="${this.sw.dim}" marker-start="url(#arr)" marker-end="url(#arr)"/>
                <text x="${(x1 + x2) / 2}" y="${textY}" text-anchor="middle" font-size="${this.font.dim}" font-family="Consolas,monospace" font-weight="700" fill="${this.dim}">${text}</text>
            </g>`;
        }

        dimV(y1, y2, x, text, side) {
            const extEndX = side === 'right' ? x - 450 : x + 450;
            const textX = side === 'right' ? x + 180 : x - 180;
            const midY = (y1 + y2) / 2;
            return `<g>
                <line x1="${extEndX}" y1="${y1}" x2="${x + (side === 'right' ? -80 : 80)}" y2="${y1}" stroke="${this.dim}" stroke-width="${this.sw.ext}"/>
                <line x1="${extEndX}" y1="${y2}" x2="${x + (side === 'right' ? -80 : 80)}" y2="${y2}" stroke="${this.dim}" stroke-width="${this.sw.ext}"/>
                <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${this.dim}" stroke-width="${this.sw.dim}" marker-start="url(#arr)" marker-end="url(#arr)"/>
                <text x="${textX}" y="${midY}" text-anchor="middle" font-size="${this.font.dim}" font-family="Consolas,monospace" font-weight="700" fill="${this.dim}" transform="rotate(-90 ${textX} ${midY})">${text}</text>
            </g>`;
        }

        buildTitleBlock() {
            const box = this.titleBlock;
            const x = box.x;
            const y = box.y;
            const w = box.w;
            const h = box.h;

            const date = new Date().toISOString().slice(0, 10);
            const dwg = State.currentId ? 'CRN-' + String(State.currentId).padStart(4, '0') : 'CRN-NEW';

            const col1W = w * 0.34;
            const col2W = w * 0.18;
            const col3W = w * 0.16;
            const col4W = w * 0.16;

            const col1X = x;
            const col2X = col1X + col1W;
            const col3X = col2X + col2W;
            const col4X = col3X + col3W;
            const col5X = col4X + col4W;

            const borderW = 60;
            const divW = 35;
            const rowH = h / 2;

            let s = '';
            s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="${this.ink}" stroke-width="${borderW}"/>`;

            [col2X, col3X, col4X, col5X].forEach(cx => {
                s += `<line x1="${cx}" y1="${y}" x2="${cx}" y2="${y + h}" stroke="${this.ink}" stroke-width="${divW}"/>`;
            });
            s += `<line x1="${col2X}" y1="${y + rowH}" x2="${x + w}" y2="${y + rowH}" stroke="${this.ink}" stroke-width="${divW}"/>`;

            const labelSize = this.font.dim * 1.0;
            const valueSize = this.font.label * 1.0;
            const bigSize = this.font.label * 1.35;

            s += this.tbCell(col1X, y, 'PROJECT', '', labelSize);
            s += this.tbText(col1X + 350, y + 1500, this.name || 'Untitled', bigSize, this.ink, true);
            s += this.tbText(col1X + 350, y + 2200, 'Single Girder EOT - Capacity ' + this.capacity + 't x Span ' + (this.span / 1000) + 'm x Lift ' + (this.lift / 1000) + 'm', labelSize, '#666');
            s += this.tbText(col1X + 350, y + h - 400, 'Preliminary drawing, not for construction.', labelSize * 0.9, '#888');

            s += this.tbCell(col2X, y, 'DRAWN BY', 'Danish Ilyas', labelSize, valueSize, this.ink, true);
            s += this.tbCell(col2X, y + rowH, 'CHECKED BY', 'Pending', labelSize, valueSize * 0.85, '#999');

            s += this.tbCell(col3X, y, 'DATE', date, labelSize, valueSize, this.ink, true, true);
            s += this.tbCell(col3X, y + rowH, 'SCALE', 'NOT TO SCALE', labelSize, labelSize, this.ink, false, true);

            s += this.tbCell(col4X, y, 'UNITS', 'mm', labelSize, valueSize, this.ink, true, true);
            s += this.tbCell(col4X, y + rowH, 'STANDARD', 'FEM ' + this.fem, labelSize, labelSize, this.ink, false, true);

            s += this.tbCell(col5X, y, 'DWG NO.', dwg, labelSize, valueSize * 1.15, this.dim, true, true);
            s += this.tbCell(col5X, y + rowH, 'REV', '01', labelSize, valueSize, this.ink, true, true);

            s += `<text x="${x + w / 2}" y="${y - 350}" text-anchor="middle" font-size="${this.font.dim * 1.2}" fill="#666" font-family="'Segoe UI'" letter-spacing="10">MODERN CRANE CO - ENGINEERING DRAWING</text>`;

            return s;
        }

        tbCell(cellX, cellY, label, value, labelSize, valueSize, valueColor, bold, mono) {
            let s = '';
            s += `<text x="${cellX + 250}" y="${cellY + 600}" font-size="${labelSize}" fill="#666" font-family="'Segoe UI'" letter-spacing="2">${escapeHtml(label)}</text>`;
            if (value) {
                const font = mono ? 'Consolas,monospace' : "'Segoe UI'";
                const weight = bold ? '700' : '400';
                s += `<text x="${cellX + 250}" y="${cellY + 1500}" font-size="${valueSize}" fill="${valueColor || this.ink}" font-family="${font}" font-weight="${weight}">${escapeHtml(value)}</text>`;
            }
            return s;
        }

        tbText(x, y, text, size, color, bold) {
            const weight = bold ? '700' : '400';
            return `<text x="${x}" y="${y}" font-size="${size}" fill="${color || this.ink}" font-family="'Segoe UI'" font-weight="${weight}">${escapeHtml(text)}</text>`;
        }
    }

    function bindEvents() {
        $('btnNew').addEventListener('click', newDesign);
        $('btnSave').addEventListener('click', save);
        $('btnDelete').addEventListener('click', remove);
        $('btnReset').addEventListener('click', () => {
            if (State.currentId) { loadDesign(State.currentId); } else { newDesign(); }
        });

        $('searchBox').addEventListener('input', () => {
            if (window._searchTimer) clearTimeout(window._searchTimer);
            window._searchTimer = setTimeout(refreshList, 220);
        });

        document.querySelectorAll('#designForm input, #designForm select, #designForm textarea').forEach(el => {
            el.addEventListener('input', () => { markDirty(); queuePreview(); });
            el.addEventListener('change', () => { markDirty(); queuePreview(); });
        });
        $('fName').addEventListener('input', e => setTitle(e.target.value));

        $('btnZoomIn').addEventListener('click', zoomIn);
        $('btnZoomOut').addEventListener('click', zoomOut);
        $('btnFit').addEventListener('click', zoomFit);
        $('btnDownloadSvg').addEventListener('click', downloadSvg);
        $('btnDownloadDxf').addEventListener('click', downloadDxf);
        $('btnPrint').addEventListener('click', () => window.print());

        $('chkDimensions').addEventListener('change', e => { State.options.showDimensions = e.target.checked; refreshPreview(); });
        $('chkTitleBlock').addEventListener('change', e => { State.options.showTitleBlock = e.target.checked; refreshPreview(); });
        $('chkGrid').addEventListener('change', e => { State.options.showGrid = e.target.checked; refreshPreview(); });

        bindNavRail();
        bindViewerInteractions();

        let resizeTimer = null;
        window.addEventListener('resize', () => {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(fitView, 120);
        });
    }

    function bindViewerInteractions() {
        const viewport = $('drawingViewport');
        if (!viewport) return;

        if (typeof ResizeObserver !== 'undefined') {
            let resizeDebounce = null;
            const ro = new ResizeObserver(() => {
                if (resizeDebounce) clearTimeout(resizeDebounce);
                resizeDebounce = setTimeout(fitView, 60);
            });
            ro.observe(viewport);
        }

        viewport.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            zoomAtPoint(e.clientX, e.clientY, factor);
        }, { passive: false });

        viewport.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            View.dragActive = true;
            View.dragStartX = e.clientX;
            View.dragStartY = e.clientY;
            viewport.classList.add('cd-dragging');
            e.preventDefault();
        });

        window.addEventListener('mousemove', (e) => {
            if (!View.dragActive) return;
            const dx = e.clientX - View.dragStartX;
            const dy = e.clientY - View.dragStartY;
            View.dragStartX = e.clientX;
            View.dragStartY = e.clientY;
            panBy(dx, dy);
        });

        window.addEventListener('mouseup', () => {
            if (View.dragActive) {
                View.dragActive = false;
                viewport.classList.remove('cd-dragging');
            }
        });

        viewport.addEventListener('dblclick', (e) => {
            if (e.target.closest('.cd-edge-toggle, .cd-topbar')) return;
            fitView();
        });

        viewport.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    const Panels = {
        left: {
            workspace: null,
            output: null
        },
        right: {
            properties: null
        }
    };

    function openPanel(side, key) {
        const target = Panels[side][key];
        if (!target) return;
        Object.keys(Panels[side]).forEach(k => {
            const p = Panels[side][k];
            if (p) p.classList.add('hidden');
            document.querySelectorAll('.cd-navrail-btn[data-panel="' + k + '"]').forEach(b => b.classList.remove('active'));
        });
        target.classList.remove('hidden');
        document.querySelectorAll('.cd-navrail-btn[data-panel="' + key + '"]').forEach(b => b.classList.add('active'));
        updateEdgeToggleStates();
        setTimeout(fitView, 220);
    }

    function closePanel(side, key) {
        const target = key ? Panels[side][key] : null;
        if (target) {
            target.classList.add('hidden');
            document.querySelectorAll('.cd-navrail-btn[data-panel="' + key + '"]').forEach(b => b.classList.remove('active'));
        } else {
            Object.keys(Panels[side]).forEach(k => {
                const p = Panels[side][k];
                if (p) p.classList.add('hidden');
                document.querySelectorAll('.cd-navrail-btn[data-panel="' + k + '"]').forEach(b => b.classList.remove('active'));
            });
        }
        updateEdgeToggleStates();
        setTimeout(fitView, 220);
    }

    function isAnyOpen(side) {
        return Object.values(Panels[side]).some(p => p && !p.classList.contains('hidden'));
    }

    function updateEdgeToggleStates() {
        const leftBtn = document.getElementById('toggleLeftPanel');
        const rightBtn = document.getElementById('toggleRightPanel');
        if (leftBtn) leftBtn.classList.toggle('cd-closed', !isAnyOpen('left'));
        if (rightBtn) rightBtn.classList.toggle('cd-closed', !isAnyOpen('right'));
    }

    function bindNavRail() {
        Panels.left.workspace = document.getElementById('panel-workspace');
        Panels.left.output = document.getElementById('panel-output');
        Panels.right.properties = document.getElementById('panel-properties');

        document.querySelectorAll('.cd-navrail-btn[data-panel]').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.panel;
                const side = Panels.left[key] ? 'left' : Panels.right[key] ? 'right' : null;
                if (!side) return;
                const isActive = btn.classList.contains('active');
                if (isActive) {
                    closePanel(side, key);
                } else {
                    openPanel(side, key);
                }
            });
        });

        document.querySelectorAll('.cd-close[data-close]').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.close;
                const side = Panels.left[key] ? 'left' : Panels.right[key] ? 'right' : null;
                if (side) closePanel(side, key);
            });
        });

        const leftEdgeBtn = document.getElementById('toggleLeftPanel');
        if (leftEdgeBtn) {
            leftEdgeBtn.addEventListener('click', () => {
                if (isAnyOpen('left')) {
                    closePanel('left');
                } else {
                    openPanel('left', 'workspace');
                }
            });
        }

        const rightEdgeBtn = document.getElementById('toggleRightPanel');
        if (rightEdgeBtn) {
            rightEdgeBtn.addEventListener('click', () => {
                if (isAnyOpen('right')) {
                    closePanel('right');
                } else {
                    openPanel('right', 'properties');
                }
            });
        }

        updateEdgeToggleStates();
    }

    async function init() {
        Loader.show('Starting');
        try {
            bindEvents();
            await refreshList();
            if (State.designs.length) {
                await loadDesign(State.designs[0].id);
            } else {
                newDesign();
            }
        } finally {
            Loader.hide();
        }
    }

    document.addEventListener('DOMContentLoaded', init);
})();
