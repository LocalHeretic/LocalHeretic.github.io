const mapState = {
    edition: 'java',
    zoom: 1,
    panX: 0,
    panY: 0,
    portals: {
        nether: [],
        overworld: []
    },
    linkedIndices: {
        nether: [],
        overworld: []
    },
    cameras: {},
    screenMarkers: {
        nether: [],
        overworld: []
    },
    selected: null,
    linked: null,
    dragging: null
};

function getMapPoints(dimension) {
    return mapState.portals[dimension];
}

function getMapCanvas(dimension) {
    return document.getElementById(`${dimension}-map`);
}

function getMapViewSize(canvas) {
    return {
        width: canvas.clientWidth,
        height: canvas.clientHeight
    };
}

function resizeMapCanvas(canvas) {
    const pixelRatio = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * pixelRatio);
    const height = Math.round(canvas.clientHeight * pixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
}

function fitMap(dimension) {
    const canvas = getMapCanvas(dimension);
    const { width, height } = getMapViewSize(canvas);
    const points = getMapPoints(dimension);
    let minX = 0;
    let maxX = 0;
    let minZ = 0;
    let maxZ = 0;

    if (points.length > 0) {
        minX = Math.min(...points.map(portal => portal.x));
        maxX = Math.max(...points.map(portal => portal.x));
        minZ = Math.min(...points.map(portal => portal.z));
        maxZ = Math.max(...points.map(portal => portal.z));
    }

    const spanX = Math.max(maxX - minX, 1);
    const spanZ = Math.max(maxZ - minZ, 1);
    const camera = mapState.cameras[dimension] || {};
    camera.centerX = (minX + maxX) / 2;
    camera.centerZ = (minZ + maxZ) / 2;
    camera.baseScale = Math.max(
        0.00001,
        Math.min((width - 72) / spanX, (height - 72) / spanZ)
    );
    mapState.cameras[dimension] = camera;
}

function getMapScale(dimension) {
    return mapState.cameras[dimension].baseScale * mapState.zoom;
}

function mapToScreen(dimension, x, z) {
    const canvas = getMapCanvas(dimension);
    const { width, height } = getMapViewSize(canvas);
    const camera = mapState.cameras[dimension];
    const scale = getMapScale(dimension);
    return {
        x: width / 2 + (x - camera.centerX) * scale + mapState.panX,
        y: height / 2 + (z - camera.centerZ) * scale + mapState.panY
    };
}

function chooseGridStep(scale) {
    const roughStep = 64 / scale;
    const power = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const normalized = roughStep / power;
    const multiple = normalized < 2 ? 1 : normalized < 5 ? 2 : 5;
    return multiple * power;
}

function drawMapGrid(context, dimension, width, height) {
    const camera = mapState.cameras[dimension];
    const scale = getMapScale(dimension);
    const step = chooseGridStep(scale);
    const topLeft = mapToWorld(dimension, 0, 0);
    const bottomRight = mapToWorld(dimension, width, height);
    const minX = Math.min(topLeft.x, bottomRight.x);
    const maxX = Math.max(topLeft.x, bottomRight.x);
    const minZ = Math.min(topLeft.z, bottomRight.z);
    const maxZ = Math.max(topLeft.z, bottomRight.z);

    context.lineWidth = 1;
    context.strokeStyle = 'rgba(255,255,255,0.07)';
    context.fillStyle = 'rgba(190,205,225,0.58)';
    context.font = '11px Segoe UI, sans-serif';
    context.beginPath();

    for (let x = Math.ceil(minX / step) * step; x <= maxX && x - minX < step * 100; x += step) {
        const screenX = mapToScreen(dimension, x, camera.centerZ).x;
        context.moveTo(screenX, 0);
        context.lineTo(screenX, height);
        context.fillText(String(Math.round(x)), screenX + 3, 13);
    }
    for (let z = Math.ceil(minZ / step) * step; z <= maxZ && z - minZ < step * 100; z += step) {
        const screenY = mapToScreen(dimension, camera.centerX, z).y;
        context.moveTo(0, screenY);
        context.lineTo(width, screenY);
        context.fillText(String(Math.round(z)), 4, screenY - 3);
    }
    context.stroke();
}

function mapToWorld(dimension, screenX, screenY) {
    const canvas = getMapCanvas(dimension);
    const { width, height } = getMapViewSize(canvas);
    const camera = mapState.cameras[dimension];
    const scale = getMapScale(dimension);
    return {
        x: camera.centerX + (screenX - width / 2 - mapState.panX) / scale,
        z: camera.centerZ + (screenY - height / 2 - mapState.panY) / scale
    };
}

function getPortalMarkerOffsets(portals) {
    const groups = new Map();
    portals.forEach((portal, index) => {
        const key = `${portal.x},${portal.z}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(index);
    });

    const offsets = new Array(portals.length);
    groups.forEach(indices => {
        indices.forEach((index, position) => {
            if (indices.length === 1) {
                offsets[index] = { x: 0, y: 0 };
                return;
            }
            const angle = (2 * Math.PI * position) / indices.length - Math.PI / 2;
            offsets[index] = {
                x: Math.cos(angle) * 11,
                y: Math.sin(angle) * 11
            };
        });
    });
    return offsets;
}

function drawPortalMap(dimension) {
    const canvas = getMapCanvas(dimension);
    resizeMapCanvas(canvas);
    const { width, height } = getMapViewSize(canvas);
    const pixelRatio = window.devicePixelRatio || 1;
    const context = canvas.getContext('2d');
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#080e18';
    context.fillRect(0, 0, width, height);
    drawMapGrid(context, dimension, width, height);

    const portals = getMapPoints(dimension);
    const offsets = getPortalMarkerOffsets(portals);
    mapState.screenMarkers[dimension] = [];
    portals.forEach((portal, index) => {
        const screen = mapToScreen(dimension, portal.x, portal.z);
        const offset = offsets[index];
        const x = screen.x + offset.x;
        const y = screen.y + offset.y;
        const isSelected = mapState.selected &&
            mapState.selected.dimension === dimension &&
            mapState.selected.index === index;
        const isLinked = mapState.linked &&
            mapState.linked.dimension === dimension &&
            mapState.linked.index === index;
        const radius = isSelected || isLinked ? 8 : 6;

        context.beginPath();
        context.arc(x, y, radius + 3, 0, 2 * Math.PI);
        context.fillStyle = isSelected
            ? 'rgba(255,180,60,0.18)'
            : isLinked
                ? 'rgba(90,220,170,0.2)'
                : 'rgba(110,170,255,0.12)';
        context.fill();
        context.beginPath();
        context.arc(x, y, radius, 0, 2 * Math.PI);
        context.fillStyle = isSelected
            ? '#ffb43c'
            : isLinked
                ? '#55e0a5'
                : dimension === 'nether' ? '#e879f9' : '#72a9ff';
        context.fill();
        context.strokeStyle = '#f5f7fb';
        context.lineWidth = 1;
        context.stroke();

        context.fillStyle = '#f2f5fa';
        context.font = '12px Segoe UI, sans-serif';
        context.fillText(portal.name || 'Unnamed', x + radius + 5, y - 3);
        context.fillStyle = 'rgba(190,205,225,0.76)';
        context.font = '10px Segoe UI, sans-serif';
        context.fillText(`Y ${portal.y}`, x + radius + 5, y + 10);
        mapState.screenMarkers[dimension].push({ x, y, index });
    });
}

function drawMaps() {
    drawPortalMap('nether');
    drawPortalMap('overworld');
    document.getElementById('zoom-level').textContent = `${Math.round(mapState.zoom * 100)}%`;
}

function getPortalDescription(portal) {
    return `${portal.name || 'Unnamed'} (${portal.x}, ${portal.y}, ${portal.z})`;
}

function selectMapPortal(dimension, index) {
    mapState.selected = { dimension, index };
    const otherDimension = dimension === 'nether' ? 'overworld' : 'nether';
    const counterpartIndex = mapState.linkedIndices[dimension][index];
    mapState.linked = counterpartIndex === null
        ? null
        : { dimension: otherDimension, index: counterpartIndex };

    const source = mapState.portals[dimension][index];
    const status = document.getElementById('map-status');
    if (counterpartIndex === null) {
        status.textContent = `${getPortalDescription(source)} has no portal in range in the ${otherDimension === 'nether' ? 'Nether' : 'Overworld'} in the selected edition.`;
    } else {
        const counterpart = mapState.portals[otherDimension][counterpartIndex];
        const direction = dimension === 'overworld' ? 'Overworld → Nether' : 'Nether → Overworld';
        status.textContent = `${direction}: ${getPortalDescription(source)} links to ${getPortalDescription(counterpart)}.`;
    }
    drawMaps();
}

function refreshMapData() {
    mapState.edition = loadEditionFromStorage();
    mapState.portals = { nether: [], overworld: [] };
    loadDataFromStorage().forEach(portal => {
        if (portal.dimension === 'nether') {
            mapState.portals.nether.push(portal);
        } else {
            mapState.portals.overworld.push(portal);
        }
    });

    mapState.linkedIndices = {
        nether: mapState.portals.nether.map(portal =>
            findClosestPortalIndex(portal, mapState.portals.overworld, 'netherToOw', mapState.edition)
        ),
        overworld: mapState.portals.overworld.map(portal =>
            findClosestPortalIndex(portal, mapState.portals.nether, 'owToNether', mapState.edition)
        )
    };
    mapState.selected = null;
    mapState.linked = null;
    mapState.panX = 0;
    mapState.panY = 0;
    document.getElementById('map-edition').textContent =
        `Link calculations: ${mapState.edition === 'java' ? 'Java' : 'Bedrock'} Edition`;
    document.getElementById('map-status').textContent = 'Select a portal to see its calculated link.';
    ['nether', 'overworld'].forEach(fitMap);
}

function zoomMaps(factor, anchorDimension = null, anchorX = null, anchorY = null) {
    const oldZoom = mapState.zoom;
    const newZoom = Math.min(32, Math.max(0.1, oldZoom * factor));
    const ratio = newZoom / oldZoom;
    if (anchorDimension !== null) {
        const canvas = getMapCanvas(anchorDimension);
        const { width, height } = getMapViewSize(canvas);
        mapState.panX += (anchorX - width / 2 - mapState.panX) * (1 - ratio);
        mapState.panY += (anchorY - height / 2 - mapState.panY) * (1 - ratio);
    }
    mapState.zoom = newZoom;
    drawMaps();
}

function handleMapPointerDown(event, dimension) {
    const canvas = event.currentTarget;
    canvas.setPointerCapture(event.pointerId);
    mapState.dragging = {
        dimension,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
        initialPanX: mapState.panX,
        initialPanY: mapState.panY
    };
}

function handleMapPointerMove(event, dimension) {
    const drag = mapState.dragging;
    if (!drag || drag.dimension !== dimension || drag.pointerId !== event.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    if (drag.moved) {
        mapState.panX = drag.initialPanX + dx;
        mapState.panY = drag.initialPanY + dy;
        drawMaps();
    }
}

function handleMapPointerUp(event, dimension) {
    const drag = mapState.dragging;
    if (!drag || drag.dimension !== dimension || drag.pointerId !== event.pointerId) return;
    if (!drag.moved) {
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        const hit = mapState.screenMarkers[dimension]
            .map(marker => ({ marker, distance: Math.hypot(marker.x - x, marker.y - y) }))
            .filter(candidate => candidate.distance <= 16)
            .sort((a, b) => a.distance - b.distance)[0];
        if (hit) selectMapPortal(dimension, hit.marker.index);
    }
    mapState.dragging = null;
}

function attachMapInteractions(dimension) {
    const canvas = getMapCanvas(dimension);
    canvas.addEventListener('pointerdown', event => handleMapPointerDown(event, dimension));
    canvas.addEventListener('pointermove', event => handleMapPointerMove(event, dimension));
    canvas.addEventListener('pointerup', event => handleMapPointerUp(event, dimension));
    canvas.addEventListener('pointercancel', () => { mapState.dragging = null; });
    canvas.addEventListener('wheel', event => {
        event.preventDefault();
        const bounds = canvas.getBoundingClientRect();
        const factor = Math.exp(-event.deltaY * 0.001);
        zoomMaps(factor, dimension, event.clientX - bounds.left, event.clientY - bounds.top);
    }, { passive: false });
}

window.onload = function() {
    refreshMapData();
    ['nether', 'overworld'].forEach(dimension => {
        attachMapInteractions(dimension);
    });
    document.getElementById('zoom-in').addEventListener('click', () => zoomMaps(1.25));
    document.getElementById('zoom-out').addEventListener('click', () => zoomMaps(0.8));
    document.getElementById('fit-maps').addEventListener('click', () => {
        mapState.zoom = 1;
        mapState.panX = 0;
        mapState.panY = 0;
        ['nether', 'overworld'].forEach(fitMap);
        drawMaps();
    });
    window.addEventListener('resize', () => {
        mapState.panX = 0;
        mapState.panY = 0;
        ['nether', 'overworld'].forEach(fitMap);
        drawMaps();
    });
    drawMaps();
};

window.addEventListener('pageshow', event => {
    if (event.persisted) {
        mapState.zoom = 1;
        refreshMapData();
        drawMaps();
    }
});
