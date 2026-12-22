import assert from 'node:assert/strict';
import { test } from 'node:test';
import { usesFor } from '../src/use-map.js';

const offer = (id, vendor = '', description = '') => ({ id, catalog: { vendor, description } });

test('search-engine credit points at free search and the exact env name', () => {
  assert.deepEqual(usesFor(offer('agg-exa', 'Exa')), [{
    plugin: 'free search', ref: 'EXA_API_KEY', where: '插件设置 → 引擎 Exa', install: 'dshmarket 里搜「free search」安装',
  }]);
  assert.equal(usesFor(offer('agg-tavily', 'Tavily'))[0].ref, 'TAVILY_API_KEY');
  assert.equal(usesFor(offer('agg-firecrawl', 'Firecrawl'))[0].ref, 'FIRECRAWL_API_KEY');
});

test('model credits point at the image plugin or the model settings, never both wrongly', () => {
  assert.equal(usesFor(offer('official-bigmodel', '智谱开放平台'))[0].ref, 'ZHIPU_API_KEY');
  assert.equal(usesFor(offer('official-google-ai-studio', 'Google AI Studio'))[0].ref, 'GEMINI_API_KEY');
  const xai = usesFor(offer('xai', 'xAI Grok'));
  assert.equal(xai[0].ref, 'XAI_API_KEY');
  assert.match(xai[0].where, /grok-sub/);
});

test('relay and openrouter credits land in the model settings, and unknown channels stay silent', () => {
  assert.equal(usesFor(offer('newapi-7', '月城公益站'))[0].plugin, '模型设置');
  assert.equal(usesFor(offer('openrouter-free', 'OpenRouter'))[0].ref, 'OPENAI_API_KEY');
  assert.deepEqual(usesFor(offer('official-modal-free', 'Modal')), []);
  assert.deepEqual(usesFor(undefined), []);
});

test('a channel never lists the same plugin/ref twice and stops at two suggestions', () => {
  const uses = usesFor(offer('x', 'Google AI Studio', '也可以配 Tavily'));
  assert.equal(new Set(uses.map(u => `${u.plugin}|${u.ref}`)).size, uses.length);
  assert.ok(uses.length <= 2);
});
