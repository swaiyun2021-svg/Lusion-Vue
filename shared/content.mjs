export function safeUrl(value) { return typeof value === 'string' && (/^https?:\/\/[^\s]+$/i.test(value) || /^\/(?!\/)/.test(value)) ? value : '' }
export function validateContent(value, siteKey) {
 if (!value || value.siteKey !== siteKey || !Number.isInteger(value.version)) throw new Error('Unexpected site or release');
 const s=value.settings;
 if (!s || typeof s.brandTitle !== 'string' || !s.hero || !s.contact || !s.projects || !s.seo || !s.footer || !Array.isArray(s.navigation) || !Array.isArray(s.socials)) throw new Error('Invalid settings');
 for (const k of ['projects','categories','world']) if (!Array.isArray(value[k])) throw new Error('Invalid '+k);
 for (const p of value.projects) if (typeof p.slug !== 'string' || !/^[\w-]+$/.test(p.slug) || typeof p.title !== 'string' || typeof p.description !== 'string' || !Array.isArray(p.categories) || !safeUrl(p.cover) || (p.video && !safeUrl(p.video)) || !(p.width>0 && p.height>0)) throw new Error('Invalid project');
 return value;
}
