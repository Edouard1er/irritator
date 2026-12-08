import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { navigationIndex, shortestRoute } from '../../web/packages/contracts/guiers-mobility.ts';
import spatial from '../../web/packages/contracts/guiers-mbane-spatial.json' with { type: 'json' };
import historical from '../../web/packages/contracts/guiers-navigation.json' with { type: 'json' };
import placements from '../../web/packages/contracts/guiers-campaign-geometries.json' with { type: 'json' };
import { request, scenario } from './verifier-11d-1.mjs';

const [nativeEvidence, evidence, api] = process.argv.slice(2);
const graph = {
  ...historical,
  sites: [...historical.sites, ...placements.sites, ...spatial.ports],
  edges: [...historical.edges, ...spatial.edges],
  nodes: [...historical.nodes, ...spatial.nodes],
};
const nodes = new Map(graph.nodes.map(node => [node.id, node]));
const edges = new Map(graph.edges.map(edge => [edge.id, edge]));
const adjacent = navigationIndex(graph, new Set());
const paths = [];
const portNodes = new Set(spatial.ports.map(port => port.nodeId));
const zoneNodes = new Map(spatial.zones.map(zone => {
  const placement = spatial.geometries.find(net => net.zoneId === zone.id);
  const node = graph.sites.find(site => site.id === placement.siteId).nodeId;
  return [zone.id, node];
}));
const destinations = [...spatial.ports.map(row => [row.id, row.nodeId]), ...zoneNodes];
for (const [portId, portNode] of destinations) {
  for (const [id, node] of destinations) {
    const route = shortestRoute(adjacent, portNode, node);
    assert.ok(route, `${portId} → ${id}`);
    const lengthM = route.reduce((sum, step) => sum + step.edge.lengthM, 0);
    const [x, y] = nodes.get(portNode).metric;
    const [tx, ty] = nodes.get(node).metric;
    const straightM = Math.hypot(tx - x, ty - y);
    assert.ok(lengthM >= straightM - 1e-6);
    if (portId === id) assert.equal(lengthM, 0);
    paths.push({ origin: portId, destination: id, lengthM, straightM, edges: route.map(step => step.edge.id) });
  }
}
for (const run of JSON.parse(readFileSync(nativeEvidence, 'utf8'))) {
  for (const boat of run.routes) {
    let currentNode;
    for (const trip of boat.trips) {
      let day = trip.startDay;
      let distance = 0;
      for (const segment of trip.segments) {
        const edge = edges.get(segment.edgeId);
        assert.ok(edge);
        const [from, to] = segment.reversed ? [edge.to, edge.from] : [edge.from, edge.to];
        if (currentNode) assert.equal(from, currentNode);
        currentNode = to;
        assert.equal(segment.fromDay, day);
        assert.ok(Math.abs(segment.toDay - segment.fromDay - edge.lengthM / (24000 * 16)) < 1e-12);
        assert.ok(Math.abs(segment.fromM - distance) < 1e-6);
        distance += edge.lengthM;
        assert.ok(Math.abs(segment.toM - distance) < 1e-6);
        day = segment.toDay;
      }
      assert.ok(day <= trip.finishDay);
    }
    assert.ok(portNodes.has(currentNode));
  }
}
let disconnected;
if (api) {
  const test = scenario(1, 1, { stayAtSite: true, hauls: [] });
  const port = spatial.ports[0];
  Object.assign(test.configuration.boats[0], { startSite: port.id, returnSite: port.id, speedKmh: 24 });
  test.configuration.blockedEdges = [port.approachEdgeId];
  const rejected = await request(api, 'guiers-campaign/preview', test);
  assert.equal(rejected.status, 422);
  assert.match(rejected.json.error.message, /aucune destination admissible|trajet|passage|itinéraire/i);
  disconnected = { test, response: rejected.json };
}
writeFileSync(evidence, JSON.stringify({ paths, disconnected }, null, 2));
console.log(`02E · ${paths.length} liaisons du catalogue et trajectoires natives vérifiées sur H-1000 et H-500`);
