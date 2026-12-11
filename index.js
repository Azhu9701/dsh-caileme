import { createRadar } from './src/radar.js';

export const inject = ['tools'];

export function apply(ctx) {
  const radar = createRadar();
  const tools = [
    {
      name: 'caileme_scan',
      description: 'Read public AI offers from Mozhenzhen and check the Cloudflare Workers AI free allocation. Returns source status and unverified candidates. Does not check account eligibility or claim offers.',
      execute: radar.scan,
    },
    {
      name: 'caileme_verify_offer',
      description: 'Check the Cloudflare Workers AI daily free allocation against its official pricing page. Does not check your account balance or billing plan.',
      execute: radar.verify,
    },
  ];

  for (const tool of tools) {
    ctx.effect(() => ctx.tools.register({
      ...tool,
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
    }));
  }
}
