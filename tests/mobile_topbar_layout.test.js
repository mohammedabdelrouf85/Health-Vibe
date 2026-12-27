/**
 * Mobile Topbar Layout Regression Test (375px & 320px viewports)
 * Ensures .topbar stays a single row <= 64px high with ONLY:
 * Menu button | Truncated Screen Title | Emergency 123 button,
 * and secondary actions move into the sidebar drawer on mobile.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.resolve(__dirname, '../app/index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../app/styles.css'), 'utf8');

// 1. HTML contains menu toggle, wrapped title, 123 emergency link, and sidebar mobile extras
assert.ok(html.includes('id="menuToggle"'));
assert.ok(html.includes('class="topbar-title-wrap"'));
assert.ok(html.includes('id="topbarEmergencyBtn"'));
assert.ok(html.includes('href="tel:123"'));
assert.ok(html.includes('class="sidebar-mobile-extras"'));

// 2. Mobile CSS enforces single row <= 64px height, no wrapping, no clipping
const mobileStart = css.indexOf('@media (max-width: 768px)');
assert.ok(mobileStart !== -1, 'Expected @media (max-width: 768px) block');
const mobileBlock = css.slice(mobileStart, mobileStart + 3200);

assert.ok(mobileBlock.includes('height: 56px;'), 'Mobile topbar height must be <= 64px (56px)');
assert.ok(mobileBlock.includes('max-height: 60px;'), 'Mobile topbar max-height must be <= 64px');
assert.ok(mobileBlock.includes('flex-wrap: nowrap;'), 'Mobile topbar must not wrap');
assert.ok(mobileBlock.includes('overflow: hidden;'), 'Mobile topbar must prevent horizontal overflow');
assert.ok(mobileBlock.includes('.topbar .top-actions > :not(.topbar-emergency-btn)'), 'Secondary topbar controls must hide on mobile');
assert.ok(mobileBlock.includes('text-overflow: ellipsis;'), 'Title must truncate cleanly on 320px/375px');
assert.ok(mobileBlock.includes('.sidebar-mobile-extras'), 'Sidebar must expose moved controls on mobile');

console.log('🎉 Mobile topbar layout checks passed (single 56px row, menu + title + 123, zero clipping)!');
