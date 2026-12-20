/* =====================================================================
   «مطبخ الروبوت» — ingredients, dishes, 2D icons and plain-Arabic
   explanations of what went wrong on a plate. Pure data + helpers,
   shared by the engine (node-testable) and the UI.
   ===================================================================== */
const FOOD = (function () {
  // g: grammatical gender (for adjectives), col: 3D/2D colour, pour: measured in cups (bowl levels)
  const ING = {
    bread:    { n: 'خبز', g: 'm', col: '#f0b45c' },
    cheese:   { n: 'جبنة', g: 'f', col: '#ffd23f' },
    tomato:   { n: 'طماطم', g: 'f', col: '#ff4b3a', wash: 1 },
    lettuce:  { n: 'خس', g: 'm', col: '#7fd55a', wash: 1 },
    cucumber: { n: 'خيار', g: 'm', col: '#3fae4a', wash: 1 },
    potato:   { n: 'بطاطا', g: 'f', col: '#c9924f', wash: 1 },
    falafel:  { n: 'فلافل', g: 'f', col: '#b26a2c' },
    chicken:  { n: 'دجاج', g: 'm', col: '#e89a4c' },
    egg:      { n: 'بيضة', g: 'f', col: '#fff4e0' },
    dough:    { n: 'عجين', g: 'm', col: '#f6dfb0' },
    zaatar:   { n: 'زعتر', g: 'm', col: '#6d8f2c' },
    chili:    { n: 'شطّة', g: 'f', col: '#e82a2a' },
    tea:      { n: 'ورق شاي', g: 'm', col: '#4f9a3a' },
    flour:    { n: 'طحين', g: 'm', col: '#f5f0e6', pour: 1 },
    milk:     { n: 'حليب', g: 'm', col: '#ffffff', pour: 1 },
    sugar:    { n: 'سكر', g: 'm', col: '#fff8f0', pour: 1 },
    smeed:    { n: 'عجينة السميد', g: 'f', col: '#f3e1b0' },
    akkawi:   { n: 'جبنة عكاوي', g: 'f', col: '#fff6dc', wash: 1 },
    ashta:    { n: 'قشطة', g: 'f', col: '#fffdf5' },
    fustuq:   { n: 'فستق حلبي', g: 'm', col: '#93c13e' },
    qater:    { n: 'قَطر', g: 'm', col: '#f0b13a' },
    ward:     { n: 'مربى الورد', g: 'm', col: '#e8508a' },
  };

  /* ---------- 2D icons (viewBox 0 0 40 40) ---------- */
  const IC = {
    bread: '<path d="M8 35V18c-3-1-4.5-4-3.5-7C6.6 5.6 13 4 20 4s13.4 1.6 15.5 7c1 3-.5 6-3.5 7v17z" fill="#e9a24a" stroke="#8a4f17" stroke-width="2" stroke-linejoin="round"/><path d="M12 31V16.5c-2-.9-2.4-2.8-1.6-4.6C12 8.6 15.6 7.6 20 7.6s8 1 9.6 4.3c.8 1.8.4 3.7-1.6 4.6V31z" fill="#ffe3a8"/><circle cx="16" cy="18" r="1" fill="#e2b46a"/><circle cx="23" cy="22" r="1" fill="#e2b46a"/><circle cx="19" cy="26" r="1" fill="#e2b46a"/>',
    cheese: '<path d="M4 25 34 12.5V31H4z" fill="#ffcf2e" stroke="#b77f00" stroke-width="2" stroke-linejoin="round"/><path d="M4 25 34 12.5 29 9.5 4 22.6z" fill="#ffe680" stroke="#b77f00" stroke-width="2" stroke-linejoin="round"/><circle cx="13" cy="27" r="2.3" fill="#e7a400"/><circle cx="24" cy="22.5" r="3.1" fill="#e7a400"/><circle cx="29.5" cy="27.5" r="1.7" fill="#e7a400"/><circle cx="18" cy="21" r="1.2" fill="#e7a400"/>',
    tomato: '<circle cx="20" cy="22.5" r="13" fill="#ff4b3a" stroke="#a8221a" stroke-width="2"/><path d="M20 11.5c-1.6-3-5.4-3.6-8-2.4 2.6.1 4.6 1.4 5.6 2.8-2.8 0-5.6 1-6.8 3 2.8-.9 5.8-.9 9.2.2 3.4-1.1 6.4-1.1 9.2-.2-1.2-2-4-3-6.8-3 1-1.4 3-2.7 5.6-2.8-2.6-1.2-6.4-.6-8 2.4z" fill="#3dbb5a" stroke="#1d7432" stroke-width="1.3" stroke-linejoin="round"/><ellipse cx="13.6" cy="19" rx="3.2" ry="2.1" fill="#fff" opacity=".5" transform="rotate(-30 13.6 19)"/>',
    lettuce: '<path d="M20 5.5c-6.2 0-12 5-13.2 12-2.2.3-3.2 3.2-1.2 5.2-2 3.4.2 7.4 4.4 7.3 2.2 3.2 7 4.2 10 2 3 2.2 7.8 1.2 10-2 4.2.1 6.4-3.9 4.4-7.3 2-2 1-4.9-1.2-5.2C32 10.5 26.2 5.5 20 5.5z" fill="#86d95e" stroke="#2c8526" stroke-width="2" stroke-linejoin="round"/><path d="M20 9.5v22.5M20 17.5l-6-4.2M20 17.5l6-4.2M20 24.5l-7.2-4.2M20 24.5l7.2-4.2" stroke="#d6f8b8" stroke-width="1.7" stroke-linecap="round" fill="none"/>',
    cucumber: '<g transform="rotate(-28 20 20)"><rect x="3.5" y="13.5" width="33" height="13" rx="6.5" fill="#3fae4a" stroke="#1b6626" stroke-width="2"/><path d="M8 17.5h24" stroke="#7fd889" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="22" r=".9" fill="#c9f5c9"/><circle cx="18" cy="23" r=".9" fill="#c9f5c9"/><circle cx="25" cy="22" r=".9" fill="#c9f5c9"/><circle cx="31" cy="21.5" r=".9" fill="#c9f5c9"/></g>',
    potato: '<path d="M7 22c-1-7 5-13 13-13 9 0 14.5 5 13.5 12.5S27 33 19 32.5 8 29 7 22z" fill="#c99150" stroke="#73491e" stroke-width="2"/><circle cx="14" cy="18" r="1.3" fill="#8a5b28"/><circle cx="24" cy="15.5" r="1.1" fill="#8a5b28"/><circle cx="27" cy="25" r="1.3" fill="#8a5b28"/><circle cx="17" cy="27" r="1" fill="#8a5b28"/><ellipse cx="14.5" cy="14.5" rx="3" ry="1.6" fill="#fff" opacity=".35" transform="rotate(-25 14.5 14.5)"/>',
    falafel: '<circle cx="12.5" cy="26" r="7.6" fill="#b5692a" stroke="#673510" stroke-width="2"/><circle cx="27.5" cy="26" r="7.6" fill="#b5692a" stroke="#673510" stroke-width="2"/><circle cx="20" cy="14" r="7.6" fill="#c47a35" stroke="#673510" stroke-width="2"/><g fill="#7fb04a"><circle cx="10" cy="24" r="1"/><circle cx="15" cy="28" r="1"/><circle cx="26" cy="24" r="1"/><circle cx="30" cy="28" r="1"/><circle cx="18" cy="12" r="1"/><circle cx="22.5" cy="16" r="1"/></g>',
    chicken: '<path d="M25.5 6.5C18.2 6.5 12 12.2 12 19.6c0 1.6.2 3 .9 4.3l-4.7 4.6c-2-.9-4.2.2-4.2 2.3 0 1.7 1.6 2.7 3.1 2.2-.6 1.6.4 3.2 2.1 3.2 2 0 3.1-2.2 2.2-4.1l4.6-4.7c1.3.6 2.8.9 4.3.9 7.4 0 13.2-6.2 13.2-13.5 0-5.6-3.6-8.3-8-8.3z" fill="#e3913f" stroke="#7d4310" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 32.5 13 29" stroke="#fff3e0" stroke-width="3" stroke-linecap="round"/><ellipse cx="22" cy="14" rx="4" ry="2.4" fill="#ffd6a0" opacity=".6" transform="rotate(-35 22 14)"/>',
    egg: '<path d="M20 5.5c6.4 0 11.5 9.2 11.5 16.2S26.4 34.5 20 34.5 8.5 28.7 8.5 21.7 13.6 5.5 20 5.5z" fill="#fff6e4" stroke="#b8925c" stroke-width="2"/><ellipse cx="15.5" cy="15.5" rx="2.6" ry="4" fill="#fff" transform="rotate(20 15.5 15.5)"/>',
    dough: '<ellipse cx="20" cy="24" rx="15.5" ry="9.5" fill="#f2d39c" stroke="#a87a3a" stroke-width="2"/><ellipse cx="20" cy="22" rx="12" ry="6.2" fill="#fff0cf"/><path d="M13 22c2-1.5 4-1.5 6 0M22 24c2-1.5 4-1.5 6 0" stroke="#e6c98e" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
    zaatar: '<path d="M4 31c1.8-8.4 8.4-14.6 16-14.6S34.2 22.6 36 31z" fill="#6a8c28" stroke="#384f10" stroke-width="2" stroke-linejoin="round"/><path d="M20 16.4c-1-4 0-8 3-10M20 16.4c-2-3-5-4.4-8-4" stroke="#4d6d1a" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="24" cy="7" rx="3" ry="1.6" fill="#86b03a" transform="rotate(-40 24 7)"/><g fill="#fff3d6"><circle cx="12" cy="27" r="1"/><circle cx="17" cy="23" r="1"/><circle cx="23" cy="25" r="1"/><circle cx="28" cy="28" r="1"/><circle cx="20" cy="29" r="1"/></g>',
    chili: '<path d="M12.5 10.5c2.4 0 3.4 1.8 3.6 4.2.8 8.3 6.6 13.7 15.6 15.8 2 .6 1.2 3.4-.8 3.4-12.4.3-21.4-8.4-21.4-19.4 0-2.2 1-4 3-4z" fill="#e8282a" stroke="#7d0d0f" stroke-width="2" stroke-linejoin="round"/><path d="M11.6 10.6c0-3 1.8-5.2 4.4-5.6" stroke="#2c8a38" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M13.5 15c.6 4 2.6 7.5 5.6 10" stroke="#ff8a8a" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
    tea: '<path d="M8 30c0-10 6-19 18-22-2 11-6 20-18 22z" fill="#4f9a3a" stroke="#22561a" stroke-width="2" stroke-linejoin="round"/><path d="M9 29c4-6 8-11 14-16" stroke="#a9db8a" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M18 33c2-6 7-10 15-11-2 7-7 11-15 11z" fill="#67b24c" stroke="#22561a" stroke-width="2" stroke-linejoin="round"/>',
    flour: '<path d="M10.5 12.5h19l3.5 22H7z" fill="#f7f2e8" stroke="#8f7a55" stroke-width="2" stroke-linejoin="round"/><path d="M12 12.5c0-3.4 3.6-6 8-6s8 2.6 8 6" fill="#fffdf7" stroke="#8f7a55" stroke-width="2"/><path d="M20 30V18M20 21l-3-2.4M20 21l3-2.4M20 25l-3-2.4M20 25l3-2.4" stroke="#d9a64a" stroke-width="1.6" stroke-linecap="round" fill="none"/>',
    milk: '<path d="M14 6h12v5.5l3.6 5.5V34a1.5 1.5 0 0 1-1.5 1.5H11.9A1.5 1.5 0 0 1 10.4 34V17l3.6-5.5z" fill="#fff" stroke="#5f86b0" stroke-width="2" stroke-linejoin="round"/><path d="M10.4 21h19.2v8H10.4z" fill="#7cb6ff"/><path d="M14 6h12v3H14z" fill="#5f86b0"/>',
    sugar: '<path d="M6 21 15 16.5 24 21 15 25.5z" fill="#fff" stroke="#9e8f7f" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 21v9l9 4.5v-9zM24 21v9l-9 4.5v-9z" fill="#f1ebe3" stroke="#9e8f7f" stroke-width="1.8" stroke-linejoin="round"/><path d="M17 12 25 8l8 4-8 4z" fill="#fff" stroke="#9e8f7f" stroke-width="1.8" stroke-linejoin="round"/><path d="M17 12v8l8 4v-8zM33 12v8l-8 4" fill="#f1ebe3" stroke="#9e8f7f" stroke-width="1.8" stroke-linejoin="round"/>',
    smeed: '<path d="M5 26c0-6 7-11 15-11s15 5 15 11-7 8-15 8-15-2-15-8z" fill="#f3e1b0" stroke="#a57b33" stroke-width="2"/><path d="M11 24c3-2 6-2 9 0s6 2 9 0" stroke="#d9b56a" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="14" cy="21" r="1" fill="#d9b56a"/><circle cx="25" cy="20" r="1" fill="#d9b56a"/>',
    akkawi: '<rect x="6" y="12" width="28" height="18" rx="4" fill="#fffaf0" stroke="#9e8f7f" stroke-width="2"/><path d="M6 17h28" stroke="#e8dfcd" stroke-width="2"/><circle cx="14" cy="23" r="1.4" fill="#e8dfcd"/><circle cx="24" cy="25" r="1.2" fill="#e8dfcd"/><circle cx="28" cy="21" r="1" fill="#e8dfcd"/>',
    ashta: '<path d="M7 28c0-4 3-6 6-7 0-5 3-9 7-9s7 4 7 9c3 1 6 3 6 7 0 3-6 5-13 5S7 31 7 28z" fill="#fffdf5" stroke="#b8a98f" stroke-width="2" stroke-linejoin="round"/><path d="M15 20c2-2 6-2 9 0" stroke="#efe6d4" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
    fustuq: '<ellipse cx="14" cy="22" rx="6" ry="8" fill="#a8d45a" stroke="#4f7a1a" stroke-width="2" transform="rotate(-25 14 22)"/><ellipse cx="26" cy="20" rx="6" ry="8" fill="#93c13e" stroke="#4f7a1a" stroke-width="2" transform="rotate(20 26 20)"/><path d="M12 18c1 2 1 5 0 8M27 16c-1 2-1 5 0 8" stroke="#d8f0a8" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
    qater: '<path d="M13 6h14v5c4 2 6 6 6 11 0 7-6 12-13 12S7 29 7 22c0-5 2-9 6-11z" fill="#ffe6a8" stroke="#a3721a" stroke-width="2" stroke-linejoin="round"/><path d="M10 22c0 5 4 9 10 9s10-4 10-9z" fill="#f0b13a"/><rect x="12" y="4" width="16" height="4" rx="2" fill="#c7882a"/>',
    ward: '<path d="M10 14h20v16a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z" fill="#ffd6e6" stroke="#a3305d" stroke-width="2"/><path d="M11 20h18v10a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3z" fill="#e8508a"/><rect x="9" y="9" width="22" height="6" rx="2" fill="#f7a6c6" stroke="#a3305d" stroke-width="2"/><circle cx="17" cy="25" r="2" fill="#ff8fb8"/><circle cx="23" cy="27" r="1.6" fill="#ff8fb8"/>',
  };
  // state badges (viewBox 0 0 16 16)
  const BADGE = {
    w: '<path d="M8 1.5c2.4 3.2 4.4 5.6 4.4 8.2a4.4 4.4 0 0 1-8.8 0c0-2.6 2-5 4.4-8.2z" fill="#3aa8ff" stroke="#fff" stroke-width="1.2"/>',
    c: '<path d="M2 12.5 11.5 3c1.3-1.3 3 .4 1.7 1.7L6 12z" fill="#dfe8ef" stroke="#465a6b" stroke-width="1.1" stroke-linejoin="round"/><path d="M2 12.5 4.2 14.6 6.4 12.3" fill="#ff8a3d" stroke="#7a3510" stroke-width="1.1" stroke-linejoin="round"/>',
    f: '<path d="M8 1.2c.8 2.6 4.4 4 4.4 8.3a4.4 4.4 0 0 1-8.8 0c0-2 1-3.1 1.9-4 .2 1.3.8 2.1 1.6 2.5 0-2.7.2-4.6.9-6.8z" fill="#ff7a1a" stroke="#fff" stroke-width="1.1"/>',
    b: '<rect x="1.5" y="3" width="13" height="10.5" rx="2" fill="#7a4a2a" stroke="#fff" stroke-width="1.1"/><rect x="3.6" y="5.2" width="8.8" height="5.8" rx="1" fill="#ffb02e"/>',
    k: '<circle cx="5" cy="10" r="3" fill="#7cc8ff" stroke="#fff" stroke-width="1"/><circle cx="11" cy="7" r="3.6" fill="#7cc8ff" stroke="#fff" stroke-width="1"/><circle cx="8.5" cy="3" r="1.8" fill="#7cc8ff" stroke="#fff" stroke-width="1"/>',
  };
  function icon(id, size) { return '<svg viewBox="0 0 40 40" width="' + (size || 28) + '" height="' + (size || 28) + '" aria-hidden="true">' + (IC[id] || '') + '</svg>'; }
  function badge(k, size) { return '<svg viewBox="0 0 16 16" width="' + (size || 13) + '" height="' + (size || 13) + '" aria-hidden="true">' + BADGE[k] + '</svg>'; }

  /* ---------- item specs: 'tomato.wc' = washed + chopped, 'egg.k3' = boiled 3 ---------- */
  function spec(s) {
    const [i, f] = s.split('.'); const o = { i, w: 0, c: 0, f: 0, b: 0, k: 0 };
    if (f) { const re = /([wcfbk])(\d*)/g; let m; while ((m = re.exec(f))) o[m[1]] += m[2] ? +m[2] : 1; }
    return o;
  }
  function item(i) { return { i, w: 0, c: 0, f: 0, b: 0, k: 0 }; }
  const same = (a, b) => a.i === b.i && a.w === b.w && a.c === b.c && a.f === b.f && a.b === b.b && a.k === b.k;

  /* ---------- dishes ----------
     plate dishes: w = items bottom→top; bowl: mix in quarter cups; pot: items + optional temp range */
  const D = {
    cheese_sw:    { n: 'ساندويش جبنة', w: 'bread cheese bread', veg: 1 },
    ct_sw:        { n: 'ساندويش جبنة وطماطم', w: 'bread cheese tomato.wc bread', veg: 1 },
    salad:        { n: 'سلطة', w: 'lettuce.wc tomato.wc cucumber.wc', veg: 1 },
    salad_hot:    { n: 'سلطة حارّة', w: 'lettuce.wc tomato.wc cucumber.wc chili', veg: 1, spicy: 1 },
    mini_salad:   { n: 'سلطة صغيرة', w: 'lettuce.wc tomato.wc', veg: 1 },
    fries:        { n: 'بطاطا مقلية', w: 'potato.wcf', veg: 1 },
    fries_big:    { n: 'بطاطا كبيرة', w: 'potato.wcf potato.wcf', veg: 1, big: 1 },
    falafel_sw:   { n: 'ساندويش فلافل', w: 'bread falafel.f falafel.f falafel.f bread', veg: 1 },
    chicken_sw:   { n: 'ساندويش دجاج', w: 'bread chicken.f lettuce.wc bread' },
    fl_wrap:      { n: 'لفّة فلافل', w: 'bread falafel.f lettuce.wc', veg: 1 },
    ck_wrap:      { n: 'لفّة دجاج', w: 'bread chicken.f lettuce.wc' },
    manakish:     { n: 'منقوشة زعتر', w: 'dough.b zaatar.b', veg: 1 },
    cheese_pie:   { n: 'فطيرة جبنة', w: 'dough.b cheese.b', veg: 1 },
    pizza:        { n: 'بيتزا', w: 'dough.b tomato.wcb cheese.b', veg: 1 },
    fried_egg:    { n: 'بيض مقلي', w: 'egg.f egg.f', veg: 1 },
    layers:       { n: 'ساندويش الطبقات', w: 'bread cheese tomato.wc cheese tomato.wc cheese tomato.wc bread', veg: 1 },
    sauce_fries:  { n: 'بطاطا بالصلصة', w: 'potato.wcf tomato.wc chili', veg: 1, spicy: 1 },
    sauce_egg:    { n: 'بيض بالصلصة', w: 'egg.f tomato.wc chili', veg: 1, spicy: 1 },
    sauce_bread:  { n: 'خبز بالصلصة', w: 'bread tomato.wc chili', veg: 1, spicy: 1 },
    chef_salad:   { n: 'سلطة الشيف', w: 'lettuce.wc cucumber.wc tomato.wc chili', veg: 1, spicy: 1 },
    green_sw:     { n: 'ساندويش أخضر', w: 'bread lettuce.wc cucumber.wc bread', veg: 1 },
    red_sw:       { n: 'ساندويش أحمر', w: 'bread tomato.wc chili bread', veg: 1, spicy: 1 },
    rainbow:      { n: 'طبق قوس قزح', w: 'tomato.wc chili lettuce.wc cucumber.wc', veg: 1, spicy: 1 },
    falafel_sw3:  { n: 'ساندويش فلافل', w: 'bread falafel.f falafel.f falafel.f bread', veg: 1 },
    falafel_plate:{ n: 'صحن فلافل', w: 'falafel.f falafel.f falafel.f falafel.f falafel.f falafel.f', veg: 1, big: 1 },
    falafel_salad:{ n: 'سلطة فلافل', w: 'lettuce.wc falafel.f falafel.f falafel.f', veg: 1 },
    combo:        { n: 'وجبة كومبو', w: 'lettuce.wc tomato.wc cucumber.wc potato.wcf', veg: 1, big: 1 },
    wrap_sauce:   { n: 'لفّة بالصلصة', w: 'bread chicken.f tomato.wc chili bread', spicy: 1 },
    cake:         { n: 'كعكة', bowl: { flour: 6, milk: 3, sugar: 2 }, st: 1, b: 1, veg: 1 },
    cake_big:     { n: 'كعكة العائلة', bowl: { flour: 12, milk: 6, sugar: 4 }, st: 1, b: 1, veg: 1, big: 1 },
    boiled_egg:   { n: 'بيضة مسلوقة', pot: 'egg.k3', veg: 1 },
    tea:          { n: 'شاي أخضر', pot: 'tea', temp: [75, 80], boiled: 1, veg: 1 },
    h_try:        { n: 'لقمة تجربة', w: 'smeed.f ashta' },
    h_cheese:     { n: 'حلاوة بالجبن', w: 'smeed.f akkawi.wf ashta' },
    halawa:       { n: 'حلاوة الجبن', w: 'smeed.f akkawi.wcf ashta fustuq.c qater' },
    halawa_ward:  { n: 'حلاوة بالورد', w: 'smeed.f akkawi.wcf ashta fustuq.c qater ward', spicy: 1 },
    halawa_diet:  { n: 'حلاوة بلا قطر', w: 'smeed.f akkawi.wcf ashta fustuq.c', veg: 1 },
    halawa_dw:    { n: 'بلا قطر مع ورد', w: 'smeed.f akkawi.wcf ashta fustuq.c ward', veg: 1, spicy: 1 },
    halawa_big:   { n: 'حلاوة عائلية', w: 'smeed.f akkawi.wcf ashta smeed.f akkawi.wcf ashta fustuq.c qater', big: 1 },
  };
  for (const id in D) {
    const d = D[id]; d.id = id;
    if (d.w) d.want = { k: 'plate', items: d.w.split(' ').map(spec) };
    else if (d.bowl) d.want = { k: 'bowl', mix: d.bowl, st: d.st || 0, b: d.b || 0 };
    else if (d.pot) d.want = { k: 'pot', items: d.pot.split(' ').map(spec), temp: d.temp || null, boiled: !!d.boiled };
  }

  /* ---------- matching ---------- */
  function match(want, v) {
    if (want.k === 'plate' || want.k === 'pot') {
      if (!v.items || v.items.length !== want.items.length) return false;
      for (let j = 0; j < want.items.length; j++) if (!same(want.items[j], v.items[j])) return false;
      if (want.k === 'pot') {
        if (want.temp && !(v.temp >= want.temp[0] && v.temp <= want.temp[1])) return false;
        if (want.boiled && !v.boiled) return false;
      }
      return true;
    }
    if (want.k === 'bowl') {
      const keys = new Set(Object.keys(want.mix).concat(Object.keys(v.mix || {})));
      for (const k of keys) if ((want.mix[k] || 0) !== ((v.mix || {})[k] || 0)) return false;
      return (v.st || 0) === want.st && (v.b || 0) === want.b;
    }
    return false;
  }

  /* ---------- words ---------- */
  const ADJ = { w: ['مغسول', 'مغسولة'], c: ['مقطّع', 'مقطّعة'], f: ['مطبوخ على النار', 'مطبوخة على النار'], b: ['مخبوز', 'مخبوزة'], k: ['مسلوق', 'مسلوقة'] };
  const adj = (k, g) => ADJ[k][g === 'f' ? 1 : 0];
  function itemName(it, short) {
    const g = (ING[it.i] || {}).g; let s = (ING[it.i] || { n: it.i }).n;
    if (short) return s;
    const a = [];
    for (const k of 'wcfbk') if (it[k] > 0) a.push(adj(k, g));
    return a.length ? s + ' ' + a.join(' ') : s;
  }
  function frac(q) { // quarters → «١½ كوب»
    const whole = Math.floor(q / 4), fr = ['', '¼', '½', '¾'][q % 4];
    return (whole ? AR(whole) : '') + fr + (q ? '' : '٠') + ' كوب';
  }
  // what is wrong with one item (same ingredient, different state)
  function itemDiff(w, g) {
    const n = (ING[w.i] || { n: w.i }).n, gen = (ING[w.i] || {}).g;
    const out = [];
    if (g.w < w.w) out.push(w.i === 'akkawi' ? 'الجبنة مالحة! انقعها بالماء (اغسلها) أولاً' : n + ' غير ' + adj('w', gen));
    if (g.w > w.w) out.push(w.w ? n + ' غُسل مرّتين' : (w.i === 'bread' ? 'الخبز مبلول! لا نغسل الخبز' : n + ' مبلول — لا يحتاج غسلاً'));
    if (g.c < w.c) out.push(n + ' غير ' + adj('c', gen));
    if (g.c > w.c) out.push(w.c ? n + ' مهروس من كثرة التقطيع' : n + ' مقطّع ولم يطلبه الزبون مقطّعاً');
    if (g.f < w.f) out.push(n + ' نيّئة — تحتاج طبخاً على النار');
    if (g.f > w.f) out.push(w.f ? n + ' احترق على النار مرّتين' : n + ' طُبخ على النار ولم يُطلب ذلك');
    if (g.b < w.b) out.push(n + ' لم يُخبز');
    if (g.b > w.b) out.push(w.b ? n + ' احترق في الفرن' : n + ' دخل الفرن ولم يُطلب ذلك');
    if (g.k < w.k) out.push(n + ' لم تُسلق كفاية (' + AR(g.k) + ' من ' + AR(w.k) + ')');
    if (g.k > w.k) out.push(n + ' مسلوقة أكثر من اللازم (' + AR(g.k) + ' بدل ' + AR(w.k) + ')');
    return out;
  }
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  // a short, kid-friendly sentence: why does this plate not match the order?
  function explain(want, got) {
    if (want.k === 'bowl') {
      const m = got.mix || {};
      for (const k in want.mix) {
        const a = m[k] || 0, b = want.mix[k];
        if (a < b) return 'ينقص ' + ING[k].n + ': في الوعاء ' + frac(a) + ' والوصفة تطلب ' + frac(b);
        if (a > b) return ING[k].n + ' زائد: في الوعاء ' + frac(a) + ' والوصفة تطلب ' + frac(b);
      }
      for (const k in m) if (!want.mix[k] && m[k]) return 'الوصفة لا تحتاج ' + ING[k].n;
      if ((got.st || 0) < want.st) return 'نسيتَ التحريك قبل الخَبز';
      if ((got.st || 0) > want.st) return 'حرّكتَ أكثر من اللازم';
      if ((got.b || 0) < want.b) return 'العجينة لم تدخل الفرن';
      if ((got.b || 0) > want.b) return 'الكعكة احترقت في الفرن';
      return 'الكعكة ليست كما في الوصفة';
    }
    const W = want.items, G = got.items || [];
    for (let j = 0; j < Math.max(W.length, G.length); j++) {
      const w = W[j], g = G[j];
      if (!g) return 'ينقصه: ' + itemName(w) + (j === W.length - 1 && W.length > 1 ? ' في الأعلى' : '');
      if (!w) return 'زيادة لم يطلبها الزبون: ' + itemName(g);
      if (w.i !== g.i) {
        const later = W.findIndex((x, t) => t > j && x.i === g.i);
        if (later >= 0) return 'الترتيب خاطئ: ' + itemName(g, 1) + ' جاء قبل ' + itemName(w, 1);
        if (W.some(x => x.i === g.i)) return 'الترتيب خاطئ: ' + itemName(g, 1) + ' في غير مكانه';
        return 'وضعتَ ' + itemName(g, 1) + ' بدل ' + itemName(w, 1);
      }
      const d = itemDiff(w, g); if (d.length) return d[0];
    }
    if (want.k === 'pot') {
      if (want.boiled && !got.boiled) return 'الماء لم يغلِ أبداً — اغلِه أولاً';
      if (want.temp && got.temp > want.temp[1]) return 'الماء ساخن جداً (' + AR(got.temp) + '°) — الشاي الأخضر يحب ' + AR(want.temp[0]) + '–' + AR(want.temp[1]) + '°';
      if (want.temp && got.temp < want.temp[0]) return 'الماء برد كثيراً (' + AR(got.temp) + '°)';
    }
    return 'الطبق ليس كما طلب الزبون';
  }
  return { ING, IC, BADGE, D, icon, badge, spec, item, same, match, itemName, explain, frac, AR };
})();
if (typeof module !== 'undefined') module.exports = FOOD;
