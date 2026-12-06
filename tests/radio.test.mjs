import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {presets, nearest, nextShow} from "../web/radio.mjs";
import {week} from "../web/schedule.mjs";

const data = JSON.parse(readFileSync(new URL("../web/schedule.json",import.meta.url)));
const items = presets(data.stations);

test("all stations tune in frequency order within their band, including the web-only preset",()=>{
  assert.equal(items.length,Object.keys(data.stations).length);
  for (const [i,item] of items.entries()) {
    assert.ok(item.position >= 0 && item.position <= 1);
    if (i && items[i-1].band === item.band) assert.ok(items[i-1].position <= item.position);
    assert.equal(nearest(items,item.band,item.position).id,item.id);
  }
  assert.equal(nearest(items,"FM",0).id,"coast");
  assert.equal(nearest(items,"AM",0).id,"vocm");
  assert.equal(nearest(items,"WEB",1).id,"ipe");
});

test("the station display skips ended slots and other stations",()=>{
  const now = Date.parse("2026-11-21T22:05:00Z");
  const rows = week(data,now,"UTC");
  const show = nextShow(rows,"cfcy",now);
  assert.equal(show.show.title,"Saturday Night Hoedown");
  assert.ok(show.start <= now && show.end > now);
  assert.notEqual(nextShow(rows,"cfcy",show.end),show);
  assert.equal(nextShow(rows,"missing",now),undefined);
});
