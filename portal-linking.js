const STORAGE_KEY = "mc_portal_matrix_data";
const EDITION_STORAGE_KEY = "mc_portal_matrix_edition";

const defaultSamples = [
    { name: "Spawn", dimension: "overworld", x: 0, y: 64, z: 0 },
    { name: "Iron Farm", dimension: "overworld", x: 800, y: 70, z: -1200 },
    { name: "Villager Breeder", dimension: "overworld", x: 120, y: 64, z: -200 },
    { name: "Nether Hub", dimension: "nether", x: 0, y: 120, z: 0 },
    { name: "Iron Farm", dimension: "nether", x: 100, y: 60, z: -150 },
    { name: "Villager Breeder", dimension: "nether", x: 95, y: 72, z: -145 }
];

function getPortalLink(owPortal, netherPortal, edition) {
    const owToNetherX = Math.floor(owPortal.x / 8);
    const owToNetherZ = Math.floor(owPortal.z / 8);
    const owToNetherDx = owToNetherX - netherPortal.x;
    const owToNetherDy = owPortal.y - netherPortal.y;
    const owToNetherDz = owToNetherZ - netherPortal.z;
    const owToNetherRange = edition === 'bedrock' ? 128 : 16;

    const netherToOwX = netherPortal.x * 8;
    const netherToOwZ = netherPortal.z * 8;
    const netherToOwDx = owPortal.x - netherToOwX;
    const netherToOwDy = owPortal.y - netherPortal.y;
    const netherToOwDz = owPortal.z - netherToOwZ;

    return {
        owToNether: {
            distance: Math.sqrt(
                owToNetherDx * owToNetherDx +
                owToNetherDy * owToNetherDy +
                owToNetherDz * owToNetherDz
            ),
            inRange: Math.abs(owToNetherDx) <= owToNetherRange &&
                Math.abs(owToNetherDz) <= owToNetherRange
        },
        netherToOw: {
            distance: Math.sqrt(
                netherToOwDx * netherToOwDx +
                netherToOwDy * netherToOwDy +
                netherToOwDz * netherToOwDz
            ),
            inRange: Math.abs(netherToOwDx) <= 128 &&
                Math.abs(netherToOwDz) <= 128
        }
    };
}

function findClosestPortalIndex(sourcePortal, candidates, direction, edition) {
    let closestIndex = null;
    let closestDistance = Infinity;

    candidates.forEach((candidate, index) => {
        const link = direction === 'owToNether'
            ? getPortalLink(sourcePortal, candidate, edition).owToNether
            : getPortalLink(candidate, sourcePortal, edition).netherToOw;

        if (link.inRange && link.distance < closestDistance) {
            closestIndex = index;
            closestDistance = link.distance;
        }
    });

    return closestIndex;
}

function loadDataFromStorage() {
    const rawData = localStorage.getItem(STORAGE_KEY);
    if (rawData) {
        try { return JSON.parse(rawData); } catch (e) { return defaultSamples; }
    }
    return defaultSamples;
}

function loadEditionFromStorage() {
    const savedEdition = localStorage.getItem(EDITION_STORAGE_KEY);
    return savedEdition === 'bedrock' ? 'bedrock' : 'java';
}
