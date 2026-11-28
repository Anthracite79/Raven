const ICON = {
  heading:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 4v16M18 4v16M6 12h12"/></svg>',
  text:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  image:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5L5 21"/></svg>',
  button:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="8" width="18" height="8" rx="4"/></svg>',
  divider:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18"/></svg>',
  spacer:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4h14M5 20h14M12 8v8M9 11l3-3 3 3M9 13l3 3 3-3"/></svg>',
  social:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  video:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none"/></svg>',
  cols2:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="8" height="14" rx="1"/><rect x="13" y="5" width="8" height="14" rx="1"/></svg>',
  cols3:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="5" height="12" rx="1"/><rect x="9.5" y="6" width="5" height="12" rx="1"/><rect x="16" y="6" width="5" height="12" rx="1"/></svg>',
  icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" fill="currentColor" stroke="none"/></svg>',
  section:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/></svg>',
  bullets:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="4" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.3" fill="currentColor" stroke="none"/><path d="M9 6h11M9 12h11M9 18h11"/></svg>',
  numbers:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 6h10M10 12h10M10 18h10"/><text x="1" y="8.5" font-size="8" fill="currentColor" stroke="none">1</text><text x="1" y="14.5" font-size="8" fill="currentColor" stroke="none">2</text><text x="1" y="20.5" font-size="8" fill="currentColor" stroke="none">3</text></svg>',
};

const cell = (w, inner='') => `<td style="vertical-align:top;width:${w};padding:8px">${inner}</td>`;

const BLOCKS = [
  { id:'b-heading', label:'Heading', cat:'Content', media:ICON.heading,
    content:'<h2 style="margin:0;padding:8px 0;font-family:Arial,Helvetica,sans-serif;color:#1d1d1f;font-size:24px">Your heading</h2>' },
  { id:'b-text', label:'Text', cat:'Content', media:ICON.text,
    content:'<p style="margin:0;padding:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#444">Write something your readers will love…</p>' },
  { id:'b-image', label:'Image', cat:'Content', media:ICON.image,
    content:{ type:'image', style:{ width:'100%', display:'block' }, attributes:{ alt:'' } } },
  { id:'b-button', label:'Button', cat:'Content', media:ICON.button,
    content:'<div style="text-align:center;padding:10px 0"><a href="https://" style="display:inline-block;padding:12px 24px;background:#1d1d1f;color:#ffffff;border-radius:8px;font-family:Arial,Helvetica,sans-serif;font-size:15px;text-decoration:none">Click here</a></div>' },
  { id:'b-divider', label:'Divider', cat:'Content', media:ICON.divider,
    content:'<hr style="border:none;border-top-style:solid;border-top-width:1px;border-top-color:#e2e2e6;margin:14px 0;width:100%"/>' },
  { id:'b-spacer', label:'Spacer', cat:'Content', media:ICON.spacer,
    content:'<div class="dx-spacer" style="height:28px;line-height:28px">&nbsp;</div>' },
  { id:'b-social', label:'Social', cat:'Content', media:ICON.social,
    content:'<div style="text-align:center;padding:10px 0;font-family:Arial,sans-serif"><a href="#" style="margin:0 8px;color:#1d1d1f;text-decoration:none">Facebook</a><a href="#" style="margin:0 8px;color:#1d1d1f;text-decoration:none">Instagram</a><a href="#" style="margin:0 8px;color:#1d1d1f;text-decoration:none">X</a></div>' },
  { id:'b-video', label:'Video', cat:'Content', media:ICON.video,
    content:'<div class="dx-video" style="text-align:center;padding:10px 0"><a href="https://www.youtube.com/" class="dx-video-link" style="display:inline-block;text-decoration:none;max-width:560px;width:100%"><img src="https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg" alt="Watch video" class="dx-video-thumb" style="width:100%;max-width:560px;display:block;border-radius:8px 8px 0 0"/><div style="background:#cc0000;color:#fff;padding:10px 18px;font-family:Arial,sans-serif;font-size:14px;font-weight:700;text-align:center;border-radius:0 0 8px 8px">&#9654; Watch on YouTube</div></a></div>' },
  { id:'b-icon', label:'Icon', cat:'Content', media:ICON.icon,
    content:'<div style="text-align:center;padding:8px 0"><span class="dx-icon" style="font-size:40px;line-height:1;color:#1d1d1f">&#11088;</span></div>' },
  { id:'b-bullets', label:'Bulleted list', cat:'Content', media:ICON.bullets,
    content:'<ul style="margin:0;padding:8px 0 8px 24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#444"><li>First item</li><li>Second item</li><li>Third item</li></ul>' },
  { id:'b-numbers', label:'Numbered list', cat:'Content', media:ICON.numbers,
    content:'<ol style="margin:0;padding:8px 0 8px 24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#444"><li>First item</li><li>Second item</li><li>Third item</li></ol>' },
  { id:'b-section', label:'Section', cat:'Layout', media:ICON.section,
    content:`<div class="dx-section" style="padding:24px;background-color:#f5f5f7;border-radius:10px;margin:8px 0"><p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#444">New section — drag blocks in here, or click this box to change its background, padding and corners.</p></div>` },
  { id:'b-cols2', label:'2 columns', cat:'Layout', media:ICON.cols2,
    content:`<table cellpadding="0" cellspacing="0" border="0" style="width:100%"><tr>${cell('50%','<p style="margin:0;font-family:Arial,sans-serif;font-size:14px;color:#444">Column one</p>')}${cell('50%','<p style="margin:0;font-family:Arial,sans-serif;font-size:14px;color:#444">Column two</p>')}</tr></table>` },
  { id:'b-cols3', label:'3 columns', cat:'Layout', media:ICON.cols3,
    content:`<table cellpadding="0" cellspacing="0" border="0" style="width:100%"><tr>${cell('33.33%','<p style="margin:0;font-family:Arial,sans-serif;font-size:14px;color:#444">One</p>')}${cell('33.33%','<p style="margin:0;font-family:Arial,sans-serif;font-size:14px;color:#444">Two</p>')}${cell('33.33%','<p style="margin:0;font-family:Arial,sans-serif;font-size:14px;color:#444">Three</p>')}</tr></table>` },
];

// Starter templates shown in the new campaign flow
const TEMPLATES = [
  { id:'blank', label:'Blank', desc:'Start from scratch',
    html:'<div style="background:#eef0f2;padding:28px 0;min-height:100%"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto;background:#ffffff;border-radius:8px"><tr><td style="padding:36px"><h1 style="font-family:Arial,Helvetica,sans-serif;margin:0 0 10px;color:#1d1d1f">Your headline</h1><p style="font-family:Arial,Helvetica,sans-serif;color:#666;margin:0;line-height:1.6">Add your content here…</p></td></tr></table></div>' },
  { id:'announcement', label:'Announcement', desc:'Big news, CTA button',
    html:'<div style="background:#eef0f2;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto;background:#fff;border-radius:8px"><tr><td style="padding:40px 36px 12px;text-align:center"><p style="font-family:Arial,sans-serif;font-size:12px;letter-spacing:.08em;color:#86868b;text-transform:uppercase;margin:0 0 12px">ANNOUNCEMENT</p><h1 style="font-family:Arial,Helvetica,sans-serif;font-size:32px;margin:0 0 16px;color:#1d1d1f;line-height:1.2">Big news is here 🎉</h1><p style="font-family:Arial,Helvetica,sans-serif;font-size:16px;color:#555;margin:0 0 28px;line-height:1.7">We are excited to share something new with you. Here is your summary in two to three sentences. Keep it clear and get to the point fast.</p><div style="margin-bottom:36px"><a href="https://" style="display:inline-block;padding:14px 28px;background:#1d1d1f;color:#fff;border-radius:10px;font-family:Arial,sans-serif;font-size:16px;font-weight:600;text-decoration:none">Learn more</a></div></td></tr></table></div>' },
  { id:'newsletter', label:'Newsletter', desc:'Hero, intro, sections',
    html:'<div style="background:#eef0f2;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto"><tr><td style="background:#1d1d1f;border-radius:8px 8px 0 0;padding:24px 32px;text-align:center"><h1 style="font-family:Arial,Helvetica,sans-serif;color:#fff;font-size:22px;margin:0;letter-spacing:-.01em">My Newsletter</h1></td></tr><tr><td style="background:#fff;padding:32px"><h2 style="font-family:Arial,Helvetica,sans-serif;font-size:22px;color:#1d1d1f;margin:0 0 12px">Hello, {{first_name}}! 👋</h2><p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#555;line-height:1.7;margin:0 0 28px">Welcome to this edition. Here is what we have been up to and what you need to know this week.</p><hr style="border:none;border-top:1px solid #e2e2e6;margin:0 0 28px"/><h3 style="font-family:Arial,Helvetica,sans-serif;font-size:17px;color:#1d1d1f;margin:0 0 10px">Section One</h3><p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#555;line-height:1.7;margin:0 0 24px">Your first topic goes here. Write two or three sentences, then add a link or button if needed.</p><h3 style="font-family:Arial,Helvetica,sans-serif;font-size:17px;color:#1d1d1f;margin:0 0 10px">Section Two</h3><p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#555;line-height:1.7;margin:0 0 24px">Your second topic goes here. Keep each section focused on one idea.</p></td></tr><tr><td style="background:#f5f5f7;border-radius:0 0 8px 8px;padding:20px 32px;text-align:center"><p style="font-family:Arial,sans-serif;font-size:12px;color:#86868b;margin:0">Reply to this email anytime — we love hearing from you.</p></td></tr></table></div>' },
  { id:'event', label:'Event Invite', desc:'Date, venue, RSVP',
    html:'<div style="background:#eef0f2;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto;background:#fff;border-radius:8px"><tr><td style="padding:40px 36px;text-align:center"><p style="font-family:Arial,sans-serif;font-size:12px;letter-spacing:.08em;color:#86868b;text-transform:uppercase;margin:0 0 10px">YOU ARE INVITED</p><h1 style="font-family:Arial,Helvetica,sans-serif;font-size:30px;margin:0 0 8px;color:#1d1d1f">Event Name 🎟</h1><p style="font-family:Arial,Helvetica,sans-serif;font-size:16px;color:#555;margin:0 0 28px">A short line about what makes this event unmissable.</p><table cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 28px;border:1px solid #e2e2e6;border-radius:10px;overflow:hidden"><tr><td style="padding:14px 24px;border-right:1px solid #e2e2e6;text-align:center"><div style="font-family:Arial,sans-serif;font-size:11px;color:#86868b;text-transform:uppercase;letter-spacing:.06em">Date</div><div style="font-family:Arial,sans-serif;font-size:16px;font-weight:600;color:#1d1d1f;margin-top:4px">Sat, Jan 1</div></td><td style="padding:14px 24px;border-right:1px solid #e2e2e6;text-align:center"><div style="font-family:Arial,sans-serif;font-size:11px;color:#86868b;text-transform:uppercase;letter-spacing:.06em">Time</div><div style="font-family:Arial,sans-serif;font-size:16px;font-weight:600;color:#1d1d1f;margin-top:4px">7:00 PM</div></td><td style="padding:14px 24px;text-align:center"><div style="font-family:Arial,sans-serif;font-size:11px;color:#86868b;text-transform:uppercase;letter-spacing:.06em">Venue</div><div style="font-family:Arial,sans-serif;font-size:16px;font-weight:600;color:#1d1d1f;margin-top:4px">The Venue</div></td></tr></table><a href="https://" style="display:inline-block;padding:14px 32px;background:#1d1d1f;color:#fff;border-radius:10px;font-family:Arial,sans-serif;font-size:16px;font-weight:600;text-decoration:none">RSVP now</a></td></tr></table></div>' },
  { id:'product', label:'Product Update', desc:'Feature highlight with image slot',
    html:'<div style="background:#f5f5f7;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto"><tr><td style="background:#1d1d1f;border-radius:8px 8px 0 0;padding:18px 32px"><span style="font-family:Arial,Helvetica,sans-serif;color:#f5f5f7;font-size:13px;font-weight:700;letter-spacing:.05em">PRODUCT UPDATE</span></td></tr><tr><td style="background:#fff;padding:0"><img src="https://placehold.co/600x260/e8e8ec/aaaaaa?text=Feature+Screenshot" alt="Feature" width="600" style="display:block;width:100%;max-width:600px;height:auto"/></td></tr><tr><td style="background:#fff;padding:32px 36px"><h2 style="font-family:Arial,Helvetica,sans-serif;font-size:24px;color:#1d1d1f;margin:0 0 12px">What is new in v2.0</h2><p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#555;line-height:1.7;margin:0 0 20px">We shipped a major update this week. Here are the highlights and what it means for you.</p><table cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-bottom:24px"><tr><td style="padding:12px 0;border-top:1px solid #f0f0f2;vertical-align:top;width:24px"><span style="font-size:18px">🚀</span></td><td style="padding:12px 0 12px 12px;border-top:1px solid #f0f0f2"><strong style="font-family:Arial,sans-serif;font-size:14px;color:#1d1d1f">Faster performance</strong><br><span style="font-family:Arial,sans-serif;font-size:13px;color:#777">Two to three words of detail here.</span></td></tr><tr><td style="padding:12px 0;border-top:1px solid #f0f0f2;vertical-align:top"><span style="font-size:18px">🎨</span></td><td style="padding:12px 0 12px 12px;border-top:1px solid #f0f0f2"><strong style="font-family:Arial,sans-serif;font-size:14px;color:#1d1d1f">New design</strong><br><span style="font-family:Arial,sans-serif;font-size:13px;color:#777">Clean, modern interface.</span></td></tr><tr><td style="padding:12px 0;border-top:1px solid #f0f0f2;vertical-align:top"><span style="font-size:18px">🔒</span></td><td style="padding:12px 0 12px 12px;border-top:1px solid #f0f0f2"><strong style="font-family:Arial,sans-serif;font-size:14px;color:#1d1d1f">Better security</strong><br><span style="font-family:Arial,sans-serif;font-size:13px;color:#777">Your data is safer than ever.</span></td></tr></table><div style="text-align:center"><a href="https://" style="display:inline-block;padding:13px 28px;background:#1d1d1f;color:#fff;border-radius:9px;font-family:Arial,sans-serif;font-size:15px;font-weight:600;text-decoration:none">Try it now</a></div></td></tr><tr><td style="background:#f5f5f7;border-radius:0 0 8px 8px;padding:16px 32px;text-align:center"><p style="font-family:Arial,sans-serif;font-size:12px;color:#86868b;margin:0">Questions? Just reply to this email.</p></td></tr></table></div>' },
  { id:'digest', label:'Weekly Digest', desc:'3-item link roundup',
    html:'<div style="background:#fffff8;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto;background:#fff;border:1px solid #e8e8e0;border-radius:4px"><tr><td style="padding:32px 36px 8px;border-bottom:3px solid #1d1d1f"><h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 4px;color:#1d1d1f;letter-spacing:-.02em">The Weekly Read</h1><p style="font-family:Arial,sans-serif;font-size:12px;color:#86868b;margin:0">Week of {{first_name}} — Issue #1</p></td></tr><tr><td style="padding:28px 36px"><p style="font-family:Georgia,serif;font-size:16px;line-height:1.7;color:#333;margin:0 0 28px;border-left:3px solid #1d1d1f;padding-left:14px;font-style:italic">"A quote or the week&#39;s key insight goes here. Keep it to one or two sentences."</p><h3 style="font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#86868b;margin:0 0 16px;padding-bottom:8px;border-bottom:1px solid #e8e8e0">THIS WEEK&#39;S PICKS</h3><table cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-bottom:16px"><tr><td style="vertical-align:top;padding-bottom:20px"><span style="font-family:Arial,sans-serif;font-size:11px;font-weight:700;color:#86868b;text-transform:uppercase;letter-spacing:.06em">01</span><h4 style="font-family:Arial,sans-serif;font-size:16px;font-weight:700;color:#1d1d1f;margin:4px 0 6px"><a href="https://" style="color:#1d1d1f;text-decoration:none">Article title or link name here</a></h4><p style="font-family:Arial,sans-serif;font-size:14px;color:#555;line-height:1.6;margin:0">One sentence on why this matters or what you found interesting about it.</p></td></tr><tr><td style="vertical-align:top;padding-bottom:20px;padding-top:16px;border-top:1px solid #f0f0f0"><span style="font-family:Arial,sans-serif;font-size:11px;font-weight:700;color:#86868b;text-transform:uppercase;letter-spacing:.06em">02</span><h4 style="font-family:Arial,sans-serif;font-size:16px;font-weight:700;color:#1d1d1f;margin:4px 0 6px"><a href="https://" style="color:#1d1d1f;text-decoration:none">Second article title</a></h4><p style="font-family:Arial,sans-serif;font-size:14px;color:#555;line-height:1.6;margin:0">What makes this worth reading this week.</p></td></tr><tr><td style="vertical-align:top;padding-top:16px;border-top:1px solid #f0f0f0"><span style="font-family:Arial,sans-serif;font-size:11px;font-weight:700;color:#86868b;text-transform:uppercase;letter-spacing:.06em">03</span><h4 style="font-family:Arial,sans-serif;font-size:16px;font-weight:700;color:#1d1d1f;margin:4px 0 6px"><a href="https://" style="color:#1d1d1f;text-decoration:none">Third pick of the week</a></h4><p style="font-family:Arial,sans-serif;font-size:14px;color:#555;line-height:1.6;margin:0">Your brief commentary or summary.</p></td></tr></table></td></tr><tr><td style="background:#fffff8;border-top:1px solid #e8e8e0;padding:16px 36px;text-align:center"><p style="font-family:Arial,sans-serif;font-size:12px;color:#86868b;margin:0">Reply to share your thoughts — we read everything.</p></td></tr></table></div>' },
  { id:'welcome', label:'Welcome', desc:'Onboarding new subscribers',
    html:'<div style="background:#f0f7ff;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden"><tr><td style="background:linear-gradient(135deg,#2563eb,#7c3aed);padding:40px 36px;text-align:center"><h1 style="font-family:Arial,Helvetica,sans-serif;color:#fff;font-size:28px;margin:0 0 8px;font-weight:700">Welcome aboard! 🎉</h1><p style="font-family:Arial,sans-serif;color:rgba(255,255,255,.85);font-size:16px;margin:0">We\'re so glad you\'re here, {{first_name|friend}}.</p></td></tr><tr><td style="padding:36px"><p style="font-family:Arial,Helvetica,sans-serif;font-size:16px;color:#374151;line-height:1.7;margin:0 0 24px">Thank you for joining us. Here\'s what you can expect:</p><table cellpadding="0" cellspacing="0" border="0" style="width:100%"><tr><td style="padding:12px 0;border-top:1px solid #f0f0f0;vertical-align:top;width:32px"><span style="font-size:20px">📬</span></td><td style="padding:12px 0 12px 12px;border-top:1px solid #f0f0f0"><strong style="font-family:Arial,sans-serif;font-size:14px;color:#1f2937">Regular updates</strong><br><span style="font-family:Arial,sans-serif;font-size:13px;color:#6b7280">We\'ll drop into your inbox once a week with our best content.</span></td></tr><tr><td style="padding:12px 0;border-top:1px solid #f0f0f0;vertical-align:top"><span style="font-size:20px">💡</span></td><td style="padding:12px 0 12px 12px;border-top:1px solid #f0f0f0"><strong style="font-family:Arial,sans-serif;font-size:14px;color:#1f2937">Exclusive tips</strong><br><span style="font-family:Arial,sans-serif;font-size:13px;color:#6b7280">Subscribers get early access and content not published anywhere else.</span></td></tr><tr><td style="padding:12px 0;border-top:1px solid #f0f0f0;vertical-align:top"><span style="font-size:20px">🤝</span></td><td style="padding:12px 0 12px 12px;border-top:1px solid #f0f0f0"><strong style="font-family:Arial,sans-serif;font-size:14px;color:#1f2937">Community</strong><br><span style="font-family:Arial,sans-serif;font-size:13px;color:#6b7280">Join thousands of readers on a shared journey.</span></td></tr></table><div style="text-align:center;margin-top:28px"><a href="https://" style="display:inline-block;padding:14px 32px;background:#2563eb;color:#fff;border-radius:8px;font-family:Arial,sans-serif;font-size:15px;font-weight:700;text-decoration:none">Explore our best content</a></div></td></tr><tr><td style="background:#f9fafb;padding:20px 36px;text-align:center"><p style="font-family:Arial,sans-serif;font-size:12px;color:#9ca3af;margin:0">Have a question? Just hit reply — we read every message.</p></td></tr></table></div>' },
  { id:'reengagement', label:'Re-engagement', desc:'Win back inactive subscribers',
    html:'<div style="background:#fdf2f8;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden"><tr><td style="padding:44px 40px;text-align:center"><p style="font-family:Arial,sans-serif;font-size:40px;margin:0 0 16px">👋</p><h1 style="font-family:Arial,Helvetica,sans-serif;font-size:26px;color:#1f2937;margin:0 0 12px;line-height:1.3">We miss you, {{first_name|friend}}.</h1><p style="font-family:Arial,Helvetica,sans-serif;font-size:16px;color:#6b7280;margin:0 0 28px;line-height:1.7">It\'s been a while since we\'ve seen you around. We\'ve been busy and would love to catch up. Here\'s what you missed:</p><div style="background:#f9fafb;border-radius:10px;padding:20px 24px;text-align:left;margin-bottom:28px"><p style="font-family:Arial,sans-serif;font-size:14px;color:#374151;margin:0 0 8px"><strong>✓</strong> Three new guides you\'ll actually use</p><p style="font-family:Arial,sans-serif;font-size:14px;color:#374151;margin:0 0 8px"><strong>✓</strong> A community of 10k+ members</p><p style="font-family:Arial,sans-serif;font-size:14px;color:#374151;margin:0"><strong>✓</strong> Exclusive content every Tuesday</p></div><a href="https://" style="display:inline-block;padding:14px 32px;background:#7c3aed;color:#fff;border-radius:8px;font-family:Arial,sans-serif;font-size:15px;font-weight:700;text-decoration:none">I\'m back — show me</a><p style="font-family:Arial,sans-serif;font-size:12px;color:#9ca3af;margin:20px 0 0">Not interested? <a href="#" style="color:#9ca3af">Unsubscribe here</a> — no hard feelings.</p></td></tr></table></div>' },
  { id:'survey', label:'Survey', desc:'Collect feedback with a CTA',
    html:'<div style="background:#f0fdf4;padding:28px 0"><table cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden"><tr><td style="background:#16a34a;padding:28px 36px;text-align:center"><h1 style="font-family:Arial,Helvetica,sans-serif;color:#fff;font-size:22px;margin:0;font-weight:700">Quick question for you 🙋</h1></td></tr><tr><td style="padding:36px"><p style="font-family:Arial,Helvetica,sans-serif;font-size:16px;color:#374151;line-height:1.7;margin:0 0 24px">Hi {{first_name|there}}, we\'re working on making things better and your opinion matters a lot. It will only take two minutes.</p><p style="font-family:Arial,sans-serif;font-size:14px;font-weight:700;color:#1f2937;margin:0 0 12px">On a scale of 1–10, how likely are you to recommend us?</p><table cellpadding="0" cellspacing="0" border="0" style="margin-bottom:24px"><tr><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">1</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">2</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">3</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">4</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">5</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">6</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">7</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">8</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">9</a></td><td style="padding:2px"><a href="https://" style="display:block;width:34px;height:34px;line-height:34px;text-align:center;background:#f3f4f6;border-radius:6px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;color:#374151;text-decoration:none">10</a></td></tr></table><div style="text-align:center"><a href="https://" style="display:inline-block;padding:14px 32px;background:#16a34a;color:#fff;border-radius:8px;font-family:Arial,sans-serif;font-size:15px;font-weight:700;text-decoration:none">Leave feedback</a></div><p style="font-family:Arial,sans-serif;font-size:13px;color:#9ca3af;margin:20px 0 0;text-align:center">Or reply to this email — we read every response.</p></td></tr></table></div>' },
];

// Extract YouTube video ID from various URL formats.
function ytId(url) {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

// Generate a UTM slug from a subject line.
function slugify(s) {
  return String(s).toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 50);
}

// ── Toolbar icons ─────────────────────────────────────────────────────────────
// One stroke weight, one box size — emoji glyphs render at different sizes and
// colours per platform, which is what made the top bar look messy.
// Module scope on purpose: mount() returns after rendering the campaign list, so
// anything declared further down never initialises and openEditor would hit a TDZ.
const svg = (d, extra = '') => `<svg class="tbi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}${extra}</svg>`;
const TB = {
  chevL: svg('<path d="M15 18l-6-6 6-6"/>'),
  chevR: svg('<path d="M9 18l6-6-6-6"/>'),
  desktop: svg('<rect x="2.5" y="4" width="19" height="12.5" rx="1.5"/><path d="M8.5 20.5h7M12 16.5v4"/>'),
  mobile: svg('<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>'),
  eye: svg('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.75"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 2.4 15.4 0 18M12 3c-2.4 2.6-2.4 15.4 0 18"/>'),
  undo: svg('<path d="M4 9.5h11.5a4.75 4.75 0 0 1 0 9.5H11M4 9.5l4.5-4.5M4 9.5L8.5 14"/>'),
  redo: svg('<path d="M20 9.5H8.5a4.75 4.75 0 0 0 0 9.5H13M20 9.5L15.5 5M20 9.5L15.5 14"/>'),
  code: svg('<path d="M8.5 6.5L3 12l5.5 5.5M15.5 6.5L21 12l-5.5 5.5"/>'),
  download: svg('<path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4 20.5h16"/>'),
  template: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M9 9v11.5"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/>'),
  check: svg('<path d="M4.5 12.5l5 5 10-11"/>'),
  smiley: svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="2.4"/>'),
};

// Curated for email subject lines — grouped so the picker reads as a list, not a dump.
const EMOJI_GROUPS = [
  ['Popular', ['🎉','✨','🔥','⭐','🎊','🥳','🙌','👏','❤️','💛','🚀','💥','🎁','😀','😍','🤩','😎','🥰','🙂','😉']],
  ['Music & events', ['🎸','🎵','🎶','🎤','🥁','🎺','🎻','🎪','🎟️','🎫','🎬','📸','🕺','💃','🤠','👢']],
  ['Time & urgency', ['⏰','⌛','📅','🗓️','⚡','🔔','📣','📢','🏁','⏳']],
  ['Food & drink', ['🍻','🍺','🥂','🍔','🌭','🍕','☕','🍰']],
  ['Outdoors', ['☀️','🌞','🌤️','🌈','⛺','🏕️','🌻','🎡']],
  ['Money & info', ['💰','💷','🏷️','💸','✅','❗','❓','👉','📍','📌','ℹ️','📝']],
];

export async function mount(el, ctx) {
  const [campaigns, audiences, accounts] = await Promise.all([
    window.api.campaignsList({ includeArchived: false }), window.api.audiencesList(), window.api.accountsList()]);

  // ── Campaign list view ──────────────────────────────────────────────────────
  if (!ctx.params.editId && !ctx.params.newCampaign) {
    const totalSent = campaigns.reduce((sum, c) => sum + (c.total_sent || 0), 0);
    const sentCampaigns = campaigns.filter(c => c.total_sent > 0).length;
    const statsRow = campaigns.length
      ? `<div class="camp-stats">
          <div class="camp-stat"><b>${campaigns.length}</b> Campaigns</div>
          <div class="camp-stat"><b>${sentCampaigns}</b> Sent</div>
          <div class="camp-stat"><b>${totalSent.toLocaleString()}</b> Total emails</div>
          <div class="camp-stat"><b>${audiences.reduce((s,a)=>s+(a.subscriber_count||0),0).toLocaleString()}</b> Subscribers</div>
        </div>` : '';
    el.innerHTML = `<div class="view-head"><div class="view-title">Campaigns</div>
        <div style="display:flex;gap:8px;align-items:center">
          <input id="camp-search" class="search" placeholder="Search campaigns…" style="width:200px"/>
          <button class="ghost-btn" id="show-archived" style="font-size:12px">&#128451; Archived</button>
          <button class="primary-btn" id="new">New campaign</button>
        </div></div>
      ${!accounts.length ? `<div class="first-run-banner">
        <div class="frb-icon">&#128231;</div>
        <div>
          <strong>Welcome to Raven!</strong> Before sending, set up your SMTP sending account.
          <button class="ghost-btn" id="banner-setup-btn">Set up account →</button>
        </div>
      </div>` : ''}
      ${statsRow}
      <div class="view-body" id="camp-list-body">
      </div>`;
    let showArchived = false;
    let archivedCampaigns = [];
    function renderCampaignList() {
      const q = el.querySelector('#camp-search')?.value.toLowerCase() || '';
      const source = showArchived ? archivedCampaigns : campaigns;
      const shown = q ? source.filter(c => (c.subject||'').toLowerCase().includes(q) || (c.description||'').toLowerCase().includes(q)) : source;
      const campCard = (c, isArchived) => {
        const sentLabel = c.total_sent > 0 ? `<span class="stat-chip">&#9993; ${c.total_sent} sent</span>` : '';
        const openRate = (c.total_sent > 0 && c.total_opens > 0) ? Math.round(c.total_opens / c.total_sent * 100) : 0;
        const openChip = openRate > 0 ? `<span class="stat-chip" style="background:#f3e8ff;color:#7c3aed;border:1px solid #d8b4fe" title="${c.total_opens} unique opens">${openRate}% open</span>` : '';
        const clickChip = (c.total_clicks > 0 && c.total_sent > 0) ? `<span class="stat-chip" style="background:#dbeafe;color:#1d4ed8;border:1px solid #93c5fd" title="${c.total_clicks} unique clicks">${Math.round(c.total_clicks/c.total_sent*100)}% click</span>` : '';
        const abLabel = c.subject_b ? '<span class="stat-chip" style="background:#e0f2fe;color:#0369a1">A/B</span>' : '';
        const welcomeLabel = c.trigger_type === 'welcome' ? '<span class="stat-chip" style="background:#fef3c7;color:#92400e" title="Auto-sends to new contacts">👋 Welcome</span>' : '';
        const rssLabel = c.rss_url ? '<span class="stat-chip" style="background:#eff6ff;color:#1d4ed8" title="'+c.rss_url+'">&#128222; RSS</span>' : '';
        const sched = c.scheduled_at ? `<span class="stat-chip" style="background:#fff7ed;color:#9a3412">&#128336; ${c.scheduled_at.slice(0,16).replace('T',' ')}</span>` : '';
        const archiveLabel = isArchived ? '<span class="stat-chip" style="background:#f3f4f6;color:#6b7280">Archived</span>' : '';
        const lastSent = c.last_sent_at ? `<span class="muted" style="font-size:11px">Last sent ${c.last_sent_at.slice(0,10)}</span>` : '';
        const descLabel = c.description ? `<span class="muted" style="font-size:11px;font-style:italic"> · ${c.description.slice(0,60)}${c.description.length>60?'…':''}</span>` : '';
        const actions = isArchived
          ? `<button class="ghost-btn" data-unarchive="${c.id}">&#9851; Restore</button>
             <button class="c-icon-btn" data-del="${c.id}" title="Delete permanently">&#10005;</button>`
          : `<button class="ghost-btn" data-edit="${c.id}">Edit</button>
             <button class="c-icon-btn" data-dup="${c.id}" title="Duplicate">&#10697;</button>
             <button class="c-icon-btn" data-exphtml="${c.id}" title="Export as HTML">&#11015;</button>
             <span class="card-act-sep"></span>
             ${c.scheduled_at ? `<button class="ghost-btn" data-unsched="${c.id}" title="Cancel scheduled send" style="color:#9a3412;height:32px;padding:0 12px;display:inline-flex;align-items:center">&#128336; Cancel</button>` : `<button class="primary-btn" data-send="${c.id}">Send &#8250;</button>`}
             <button class="c-icon-btn" data-archive="${c.id}" title="Archive">&#128451;</button>`;
        const audLabel = audiences.find(a => a.id === c.audience_id);
        const audChip = audLabel ? `<span class="stat-chip" style="background:#f3f4f6;color:#6b7280;font-size:11px">&#128101; ${audLabel.name}</span>` : '';
        const chips = [sentLabel, openChip, clickChip, abLabel, welcomeLabel, rssLabel, sched, audChip, archiveLabel].filter(Boolean).join('');
        return `<div class="card"><div class="card-main">
          <div class="card-title">${c.subject||'(untitled)'}</div>
          <div class="card-meta-line">${c.last_sent_at ? 'Last sent '+c.last_sent_at.slice(0,10) : (c.status||'draft')+' — not yet sent'}${c.description ? ' · '+c.description.slice(0,50)+(c.description.length>50?'…':'') : ''}</div>
          ${chips ? `<div class="card-chip-row">${chips}</div>` : ''}</div>
          <div class="card-actions">${actions}</div></div>`;
      };
      el.querySelector('#camp-list-body').innerHTML = shown.length ? shown.map(c => campCard(c, showArchived)).join('')
        : (q ? '<div class="empty">No campaigns match your search.</div>'
          : showArchived ? '<div class="empty">No archived campaigns.</div>'
          : '<div class="empty">No campaigns yet. Click "New campaign" to get started.</div>');
      wireListButtons();
    }
    renderCampaignList();
    el.querySelector('#camp-search').oninput = renderCampaignList;
    el.querySelector('#show-archived').onclick = async () => {
      showArchived = !showArchived;
      const btn = el.querySelector('#show-archived');
      btn.textContent = showArchived ? '&#128231; Active' : '&#128451; Archived';
      btn.classList.toggle('primary-btn', showArchived);
      btn.classList.toggle('ghost-btn', !showArchived);
      if (showArchived && !archivedCampaigns.length) {
        archivedCampaigns = await window.api.campaignsList({ includeArchived: true }).then(all => all.filter(c => c.archived_at));
      }
      renderCampaignList();
    };
    // Keyboard shortcuts in campaign list: Cmd+N = new, / = focus search
    function onListKey(e) {
      if (!el.isConnected) { document.removeEventListener('keydown', onListKey); return; }
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') { e.preventDefault(); el.querySelector('#new')?.click(); }
      if (e.key === '/' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
        e.preventDefault(); el.querySelector('#camp-search')?.focus();
      }
    }
    document.addEventListener('keydown', onListKey);

    function wireListButtons() {

    async function showTemplatePicker() {
      const modal = document.createElement('div');
      modal.className = 'tmpl-overlay';
      // Load user-saved templates alongside built-ins
      const userTemplates = await window.api.templatesList().catch(() => []);
      const userCards = userTemplates.map(t => `<button class="tmpl-card" data-utid="${t.id}">
        <div class="tmpl-icon">&#128190;</div>
        <div class="tmpl-name">${t.name}</div>
        <div class="tmpl-desc">${t.description||'Saved template'}</div>
      </button>`).join('');
      modal.innerHTML = `<div class="tmpl-panel">
        <div class="tmpl-head"><h3>Choose a starting template</h3><button class="ghost-btn" id="tmpl-close">&#10005;</button></div>
        ${userCards ? `<div class="tmpl-section-label">Your saved templates</div><div class="tmpl-grid">${userCards}</div><div class="tmpl-section-label">Built-in templates</div>` : ''}
        <div class="tmpl-grid">
          ${TEMPLATES.map(t=>`<button class="tmpl-card" data-tid="${t.id}">
            <div class="tmpl-icon">${t.label[0]}</div>
            <div class="tmpl-name">${t.label}</div>
            <div class="tmpl-desc">${t.desc}</div>
          </button>`).join('')}
        </div></div>`;
      document.body.appendChild(modal);
      modal.querySelector('#tmpl-close').onclick = () => modal.remove();
      modal.querySelectorAll('[data-tid]').forEach(b => b.onclick = () => {
        const t = TEMPLATES.find(x => x.id === b.dataset.tid);
        modal.remove();
        openEditor({ _templateHtml: t ? t.html : null });
      });
      modal.querySelectorAll('[data-utid]').forEach(b => b.onclick = async () => {
        const t = await window.api.templateLoad(Number(b.dataset.utid));
        modal.remove();
        if (t) openEditor({ _templateHtml: t.html, _designJson: t.design_json });
      });
    }

    const bannerBtn = el.querySelector('#banner-setup-btn'); if (bannerBtn) bannerBtn.onclick = () => document.querySelector('.nav-item[data-view=accounts]')?.click();
    el.querySelector('#new').onclick = () => showTemplatePicker();
    el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openEditor(campaigns.find(c => c.id == b.dataset.edit)));
    el.querySelectorAll('[data-dup]').forEach(b => b.onclick = async () => {
      await window.api.campaignDuplicate(Number(b.dataset.dup));
      mount(el, ctx);
    });
    el.querySelectorAll('[data-archive]').forEach(b => b.onclick = async () => {
      await window.api.campaignArchive(Number(b.dataset.archive));
      const idx = campaigns.findIndex(c => c.id == b.dataset.archive);
      if (idx >= 0) campaigns.splice(idx, 1);
      renderCampaignList();
    });
    el.querySelectorAll('[data-unarchive]').forEach(b => b.onclick = async () => {
      await window.api.campaignUnarchive(Number(b.dataset.unarchive));
      const idx = archivedCampaigns.findIndex(c => c.id == b.dataset.unarchive);
      if (idx >= 0) archivedCampaigns.splice(idx, 1);
      renderCampaignList();
    });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (confirm('Delete this campaign?')) {
        const undo = await window.api.campaignDelete(Number(b.dataset.del));
        await mount(el, ctx);
        if (undo && undo.trashId) window.toastAction(`Deleted "${undo.label}"`, 'Undo', async () => {
          await window.api.trashRestore(undo.trashId);
          await mount(el, ctx);
          window.toast('Campaign restored', 'success');
        });
      }
    });
    el.querySelectorAll('[data-exphtml]').forEach(b => b.onclick = async () => {
      const r = await window.api.campaignExportHtml(Number(b.dataset.exphtml));
      if (r.ok) window.toast && window.toast('Exported & opened in browser', 'success');
      else if (!r.canceled) window.toast && window.toast('Export failed: ' + (r.error||'unknown'), 'error', 5000);
    });
    el.querySelectorAll('[data-send]').forEach(b => b.onclick = () => {
      ctx.params = { sendCampaignId: Number(b.dataset.send) };
      import('./send.js').then(m => { el.innerHTML = ''; m.mount(el, ctx); });
    });
    el.querySelectorAll('[data-unsched]').forEach(b => b.onclick = async () => {
      const id = Number(b.dataset.unsched);
      const c = campaigns.find(x => x.id === id);
      if (!c || !confirm(`Cancel the scheduled send for "${c.subject||'(untitled)'}"?\n\nThe campaign will return to draft status and you can reschedule or send manually.`)) return;
      await window.api.campaignSave({ ...c, id, scheduled_at: null });
      c.scheduled_at = null;
      renderCampaignList();
      window.toast && window.toast('Scheduled send cancelled', 'success');
    });
    } // end wireListButtons
    return;
  }

  // ── Campaign editor ─────────────────────────────────────────────────────────
  function openEditor(c) {
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    el.innerHTML = `
      <div class="ed">
        <div class="ed-head">
        <div class="ed-top">
          <div class="ed-top-left">
            <button class="ghost-btn ed-close" id="back">${TB.chevL}<span>Close</span></button>
          </div>
          <div class="ed-top-right">
            <span class="ed-meta" id="wc-hint" title="Word count · estimated read time · email size"></span>
            <span class="autosave-hint" id="autosave-hint"></span>
            <div class="ed-devices">
              <button class="ed-dev active" data-dev="Desktop" title="Desktop view">${TB.desktop}</button>
              <button class="ed-dev" data-dev="Mobile" title="Mobile view (375px)">${TB.mobile}</button>
            </div>
            <span class="ed-sep"></span>
            <button class="ed-icon" id="preview-btn" title="Preview with real merge tags">${TB.eye}</button>
            <button class="ed-icon" id="browser-preview-btn" title="Open full preview in browser">${TB.globe}</button>
            <span class="ed-sep"></span>
            <button class="ed-icon" id="undo" title="Undo">${TB.undo}</button>
            <button class="ed-icon" id="redo" title="Redo">${TB.redo}</button>
            <span class="ed-sep"></span>
            <button class="ed-icon" id="html-mode" title="Edit raw HTML">${TB.code}</button>
            <button class="ed-icon" id="export-html" title="Export email HTML">${TB.download}</button>
            <button class="ed-icon" id="save-tmpl" title="Save as template">${TB.template}</button>
            <button class="ed-icon" id="gear" title="Campaign settings">${TB.gear}</button>
            <span class="ed-sep"></span>
            <button class="ghost-btn" id="send-btn">Send ${TB.chevR}</button>
            <button class="primary-btn" id="save">Save</button>
          </div>
        </div>
        <div class="ed-subject-row">
          <label class="ed-subject-label" for="subject">Subject</label>
          <div class="ed-subject-wrap">
            <input id="subject" class="ed-subject" placeholder="Write a subject line that makes people open it…" value="${esc(c.subject)}"/>
            <button type="button" class="ed-emoji-btn" id="emoji-btn" title="Insert emoji">${TB.smiley}</button>
            <span class="char-count" id="char-count"></span>
          </div>
          <div class="emoji-pop hidden" id="emoji-pop"></div>
        </div>
        </div>
        <div class="ed-pop hidden" id="pop">
          <h4>Campaign settings</h4>
          <div class="inbox-preview" id="inbox-preview">
            <div class="inbox-preview-label">Inbox preview</div>
            <div class="inbox-preview-row">
              <div class="inbox-preview-from">${esc(accounts[0]?.from_name || accounts[0]?.name || 'You')}</div>
              <div class="inbox-preview-time">Just now</div>
            </div>
            <div class="inbox-preview-subject" id="ipv-subject">${esc(c.subject) || '<span style="color:#bbb">Subject line</span>'}</div>
            <div class="inbox-preview-pre" id="ipv-pre">${esc(c.preheader) || '<span style="color:#ccc">Preview text…</span>'}</div>
          </div>
          <label class="fld"><span>Preview text (shows after subject in inbox) <span class="muted" id="pre-count" style="font-weight:400"></span></span><input id="preheader" placeholder="Give readers a taste of what is inside… (90 chars ideal)" value="${esc(c.preheader)}"/></label>
          <label class="fld"><span>B subject line <span class="muted">(A/B test — leave blank to send only one subject)</span></span><input id="subject-b" placeholder="Alternate subject for ~50% of recipients" value="${esc(c.subject_b)}"/></label>
          <label class="fld"><span>Auto-send winner to non-openers after <span class="muted">(hours — 0 = manual only)</span></span><input id="ab-winner-hours" type="number" min="0" value="${c.ab_send_winner_hours||0}" style="width:80px" /></label>
          <label class="fld"><span>Internal notes <span class="muted">(not sent — for your reference)</span></span><textarea id="description" rows="2" placeholder="What is this campaign for? Who is the audience? Any notes.">${esc(c.description)}</textarea></label>
          <label class="fld"><span>Audience</span><select id="audience">${audiences.map(a=>`<option value="${a.id}"${c.audience_id==a.id?' selected':''}>${a.name}</option>`).join('')}</select></label>
          <label class="fld"><span>Send from account</span><select id="account">${accounts.map(a=>`<option value="${a.id}"${c.account_id==a.id?' selected':''}>${a.name}</option>`).join('')}</select></label>
          <label class="fld"><span>From name override <span class="muted">(leave blank to use account default)</span></span><input id="from-name-override" placeholder="e.g. Sarah from Acme" value="${esc(c.from_name_override||'')}"/></label>
          <label class="fld"><span>From email override <span class="muted">(leave blank to use account default)</span></span><input id="from-email-override" type="email" placeholder="sarah@acme.com" value="${esc(c.from_email_override||'')}"/></label>
          <label class="fld"><span>UTM campaign slug (GA4 tracking)</span><input id="utm" value="${esc(c.utm_campaign)}" placeholder="auto-filled from subject"/></label>
          <label class="fld"><span>Schedule send <span class="muted">(optional — leave blank to send manually)</span></span><input id="scheduled-at" type="datetime-local" value="${c.scheduled_at ? c.scheduled_at.replace(' ', 'T').slice(0,16) : ''}"/></label>
          <label class="fld fld-toggle"><input type="checkbox" id="welcome-trigger" ${c.trigger_type==='welcome'?'checked':''}/><span><b>Welcome email</b> — automatically send to new contacts when they join the audience</span></label>
          <label class="fld"><span>RSS feed URL <span class="muted">(auto-send when new items are posted)</span></span><input id="rss-url" type="url" value="${c.rss_url||''}" placeholder="https://yourblog.com/feed.xml" /></label>
          <label class="fld"><span>Insert merge tag into selected text</span><select id="mergetag"><option value="">Choose field…</option></select></label>
          <label class="fld fld-toggle"><input type="checkbox" id="footer-toggle" checked/><span>Add unsubscribe footer to every send</span></label>
          <div id="spam-score-area" style="margin-top:10px;padding:10px;border-radius:6px;background:#f9fafb;display:none"></div>
        </div>
        <div class="ed-body">
          <div class="ed-canvas"><div id="gjs"></div></div>
          <aside class="ed-side">
            <div class="ed-pane" id="pane-blocks">
              <div class="ed-side-head">Content blocks</div>
              <div id="blocks-c"></div>
            </div>
            <div class="ed-pane hidden" id="pane-edit">
              <button class="ed-backblocks" id="backblocks">&#8249; All blocks</button>
              <div class="ed-pane-title" id="edit-title">Block</div>
              <div id="traits-c"></div>
              <div class="ed-style-title">Style</div>
              <div id="mini" class="ed-mini-style"></div>
            </div>
          </aside>
        </div>
      </div>
      <div class="html-overlay hidden" id="html-overlay">
        <div class="html-overlay-head">
          <span style="font-weight:600;font-size:14px">HTML source editor</span>
          <div style="display:flex;gap:8px">
            <button class="ghost-btn" id="html-discard">Discard changes</button>
            <button class="primary-btn" id="html-apply">Apply HTML</button>
          </div>
        </div>
        <div id="html-cm-wrap"></div>
      </div>
      <div class="preview-overlay hidden" id="preview-overlay">
        <div class="preview-panel">
          <div class="preview-head">
            <div class="preview-subject"><b>Subject:</b> <span id="pv-subject"></span></div>
            <div class="preview-head-right">
              <button id="pv-prev" class="ghost-btn" style="padding:4px 10px;font-size:18px;line-height:1" title="Previous contact">&#8249;</button><select id="pv-contact" class="pv-contact-select" title="Preview as a specific contact"><option value="">First subscribed contact</option></select><button id="pv-next" class="ghost-btn" style="padding:4px 10px;font-size:18px;line-height:1" title="Next contact">&#8250;</button>
              <div class="ed-devices">
                <button class="ed-dev active" data-pdev="100%" title="Desktop">${TB.desktop}</button>
                <button class="ed-dev" data-pdev="375px" title="Mobile">${TB.mobile}</button>
              </div>
              <button class="ghost-btn" id="pv-dark" title="Toggle dark mode preview" style="font-size:11px">🌙 Dark mode</button>
              <button class="ghost-btn" id="pv-close">&#10005; Close</button>
            </div>
          </div>
          <div class="preview-frame-wrap" id="pv-wrap">
            <iframe id="pv-frame" class="preview-frame"></iframe>
          </div>
        </div>
      </div>`;

    // ── GrapesJS init ──────────────────────────────────────────────────────────
    // Custom image upload handler — routes through IPC to image-host.js
    const fileToB64 = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    const handleImageUpload = async (e) => {
      const files = e.dataTransfer ? e.dataTransfer.files : e.target?.files;
      if (!files || !files.length) return;
      // Capture selected component NOW — selection may be lost by the time async upload completes
      const sel = editor.getSelected();
      const imgTarget = sel && (sel.get('type') === 'image' ? sel : (sel.findType && sel.findType('image')[0]));
      for (const file of files) {
        try {
          const b64 = await fileToB64(file);
          const url = await window.api.imageUpload(file.name, b64);
          console.log('[imageUpload] url:', url);
          editor.AssetManager.add([{ src: url, type: 'image', name: file.name }]);
          if (imgTarget) {
            imgTarget.set('src', url);
            imgTarget.addAttributes({ src: url });
          }
          const imgSrcInput = el.querySelector('#img-src');
          if (imgSrcInput) imgSrcInput.value = url;
          // Verify the URL is publicly reachable
          const check = await window.api.imageVerifyUrl(url).catch(() => null);
          if (!check || !check.ok) {
            const reason = check ? `HTTP ${check.status}${check.error ? ' — '+check.error : ''}` : 'network error';
            alert(`Image uploaded but the URL returned ${reason}.\n\nURL: ${url}\n\nCheck your FTP settings:\n• "Web root on FTP server" should be the FTP path that maps to your domain root (e.g. /public_html/)\n• The computed URL path is derived by stripping that prefix from the remote path`);
          } else {
            window.toast && window.toast('Image uploaded and verified ✓', 'success');
          }
        } catch (err) {
          const msg = (err && (err.message || String(err))) || 'Unknown error';
          console.error('[imageUpload]', msg, err);
          alert('Image upload failed:\n\n' + msg);
        }
      }
    };

    // ── Native image cropper ──────────────────────────────────────────────────
    // Loads the image through the main process as a data: URI so the canvas isn't
    // tainted by cross-origin rules, then re-uploads the cropped result.
    const setH = (n, h) => { n['inner' + 'HTML'] = h; };
    const RATIOS = [['Free', 0], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['3:4', 3 / 4]];
    const openCropper = async (comp) => {
      const srcUrl = (comp.getAttributes && comp.getAttributes().src) || comp.get('src') || '';
      if (!srcUrl) return alert('This image has no source to crop.');

      const back = document.createElement('div');
      back.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center';
      setH(back, '<div style="background:#fff;border-radius:14px;padding:18px;max-width:92vw;max-height:92vh;display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 60px rgba(0,0,0,.35)">'
        + '<div style="font-size:15px;font-weight:700;color:#1d1d1f">Crop image</div>'
        + '<div id="cr-load" style="font-size:13px;color:#86868b">Loading image…</div>'
        + '<div id="cr-stage" style="position:relative;line-height:0;overflow:hidden;background:#f5f5f7;border-radius:8px;align-self:center;display:none;cursor:crosshair"></div>'
        + '<div id="cr-tools" style="display:none;align-items:center;gap:6px;flex-wrap:wrap">'
        + '<span style="font-size:12px;color:#86868b;margin-right:2px">Shape</span>'
        + RATIOS.map((r, i) => `<button data-r="${r[1]}" class="cr-ratio" style="padding:5px 10px;border:1px solid #d8d8db;background:${i ? '#fff' : '#1d1d1f'};color:${i ? '#1d1d1f' : '#fff'};border-radius:7px;font-size:12px;cursor:pointer">${r[0]}</button>`).join('')
        + '<span id="cr-size" style="font-size:12px;color:#86868b;margin-left:auto"></span></div>'
        + '<div style="display:flex;gap:8px;justify-content:flex-end">'
        + '<button id="cr-cancel" style="padding:8px 16px;border:1px solid #d8d8db;background:#fff;border-radius:8px;font-size:13px;cursor:pointer">Cancel</button>'
        + '<button id="cr-apply" style="padding:8px 18px;border:none;background:#2563eb;color:#fff;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer" disabled>Apply crop</button>'
        + '</div></div>');
      document.body.appendChild(back);
      const close = () => back.remove();
      back.addEventListener('mousedown', e => { if (e.target === back) close(); });
      back.querySelector('#cr-cancel').onclick = close;

      let dataUri;
      try {
        dataUri = await window.api.imageFetch(srcUrl);
      } catch (err) {
        close();
        return alert('Could not load the image for cropping:\n\n' + (err.message || err));
      }
      const img = new Image();
      img.src = dataUri;
      try { await img.decode(); } catch { close(); return alert('That image could not be decoded.'); }

      // Fit the image into the available modal space
      const maxW = Math.min(window.innerWidth * 0.8, 780);
      const maxH = window.innerHeight * 0.62;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
      const dispW = Math.round(img.naturalWidth * scale);
      const dispH = Math.round(img.naturalHeight * scale);

      const stage = back.querySelector('#cr-stage');
      const tools = back.querySelector('#cr-tools');
      back.querySelector('#cr-load').style.display = 'none';
      stage.style.display = 'block';
      tools.style.display = 'flex';
      stage.style.width = dispW + 'px';
      stage.style.height = dispH + 'px';
      img.style.cssText = `width:${dispW}px;height:${dispH}px;display:block;user-select:none;-webkit-user-drag:none`;
      stage.appendChild(img);

      const boxEl = document.createElement('div');
      boxEl.style.cssText = 'position:absolute;border:1px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.45);cursor:move;display:none;box-sizing:border-box';
      const CORNERS = [['nw', 'top:-5px;left:-5px;cursor:nwse-resize'], ['ne', 'top:-5px;right:-5px;cursor:nesw-resize'],
                       ['sw', 'bottom:-5px;left:-5px;cursor:nesw-resize'], ['se', 'bottom:-5px;right:-5px;cursor:nwse-resize']];
      CORNERS.forEach(([k, css]) => {
        const h = document.createElement('div');
        h.dataset.corner = k;
        h.style.cssText = 'position:absolute;width:11px;height:11px;background:#fff;border:1px solid #7a7a7f;border-radius:2px;' + css;
        boxEl.appendChild(h);
      });
      stage.appendChild(boxEl);

      let ratio = 0;
      let box = { x: 0, y: 0, w: 0, h: 0 };
      const sizeLbl = back.querySelector('#cr-size');
      const applyBtn = back.querySelector('#cr-apply');
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

      const draw = () => {
        const on = box.w > 8 && box.h > 8;
        boxEl.style.display = on ? 'block' : 'none';
        applyBtn.disabled = !on;
        applyBtn.style.opacity = on ? '1' : '.5';
        if (!on) { sizeLbl.textContent = ''; return; }
        boxEl.style.left = box.x + 'px'; boxEl.style.top = box.y + 'px';
        boxEl.style.width = box.w + 'px'; boxEl.style.height = box.h + 'px';
        sizeLbl.textContent = `${Math.round(box.w / scale)} × ${Math.round(box.h / scale)} px`;
      };

      // Keep the box inside the image, honouring the locked ratio from a fixed anchor corner
      const shape = (x1, y1, x2, y2) => {
        let x = Math.min(x1, x2), y = Math.min(y1, y2);
        let w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
        if (ratio) {
          if (w / h > ratio) w = h * ratio; else h = w / ratio;
          if (x2 < x1) x = x1 - w;
          if (y2 < y1) y = y1 - h;
        }
        if (x < 0) { w += x; x = 0; }
        if (y < 0) { h += y; y = 0; }
        if (x + w > dispW) w = dispW - x;
        if (y + h > dispH) h = dispH - y;
        if (ratio) { if (w / h > ratio) w = h * ratio; else h = w / ratio; }
        box = { x, y, w, h };
      };

      let drag = null;
      stage.addEventListener('mousedown', e => {
        const r = stage.getBoundingClientRect();
        const px = clamp(e.clientX - r.left, 0, dispW), py = clamp(e.clientY - r.top, 0, dispH);
        const corner = e.target.dataset && e.target.dataset.corner;
        if (corner) {
          // anchor = the corner diagonally opposite the one being dragged
          drag = { mode: 'resize', ax: corner.includes('w') ? box.x + box.w : box.x, ay: corner.includes('n') ? box.y + box.h : box.y };
        } else if (e.target === boxEl) {
          drag = { mode: 'move', dx: px - box.x, dy: py - box.y };
        } else {
          drag = { mode: 'draw', ax: px, ay: py };
          box = { x: px, y: py, w: 0, h: 0 };
        }
        e.preventDefault();
      });
      const onMove = e => {
        if (!drag) return;
        const r = stage.getBoundingClientRect();
        const px = clamp(e.clientX - r.left, 0, dispW), py = clamp(e.clientY - r.top, 0, dispH);
        if (drag.mode === 'move') {
          box.x = clamp(px - drag.dx, 0, dispW - box.w);
          box.y = clamp(py - drag.dy, 0, dispH - box.h);
        } else {
          shape(drag.ax, drag.ay, px, py);
        }
        draw();
      };
      const onUp = () => { drag = null; };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      const origClose = close;
      back.querySelector('#cr-cancel').onclick = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        origClose();
      };

      back.querySelectorAll('.cr-ratio').forEach(b => b.onclick = () => {
        ratio = Number(b.dataset.r);
        back.querySelectorAll('.cr-ratio').forEach(o => {
          o.style.background = o === b ? '#1d1d1f' : '#fff';
          o.style.color = o === b ? '#fff' : '#1d1d1f';
        });
        if (box.w > 8) { shape(box.x, box.y, box.x + box.w, box.y + box.h); draw(); }
      });

      // Start with a sensible default selection: the middle 80%
      box = { x: dispW * 0.1, y: dispH * 0.1, w: dispW * 0.8, h: dispH * 0.8 };
      draw();

      applyBtn.onclick = async () => {
        applyBtn.disabled = true;
        applyBtn.textContent = 'Cropping…';
        try {
          const sx = Math.round(box.x / scale), sy = Math.round(box.y / scale);
          const sw = Math.max(1, Math.round(box.w / scale)), sh = Math.max(1, Math.round(box.h / scale));
          const cv = document.createElement('canvas');
          cv.width = sw; cv.height = sh;
          cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
          const isPng = /^data:image\/png/i.test(dataUri) || /\.png(\?|$)/i.test(srcUrl);
          const out = cv.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
          const base = (srcUrl.split('/').pop() || 'image').split('?')[0].replace(/\.[^.]+$/, '').slice(0, 40) || 'image';
          const name = `${base}_crop.${isPng ? 'png' : 'jpg'}`;
          const url = await window.api.imageUpload(name, out.split(',')[1]);
          editor.AssetManager.add([{ src: url, type: 'image', name }]);
          comp.set('src', url);
          comp.addAttributes({ src: url });
          const inp = el.querySelector('#img-src');
          if (inp) inp.value = url;
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          origClose();
          window.toast && window.toast('Image cropped ✓', 'success');
        } catch (err) {
          applyBtn.disabled = false;
          applyBtn.textContent = 'Apply crop';
          alert('Crop failed:\n\n' + (err.message || err));
        }
      };
    };

    // Mobile responsive CSS (mirrors the email's media query) so the editor canvas + preview reflect
    // the per-element "Font size on mobile" / width / hide settings when viewed at phone width.
    const MOBILE_CSS = '@media(max-width:480px){'
      + [12,14,16,18,20,22,24,26,28,30,32,36,40,48].map(n => `.dx-m-fs-${n}{font-size:${n}px!important}`).join('')
      + ['25','33','50','75','100'].map(w => `.dx-m-w-${w}{width:${w}%!important;max-width:${w}%!important}`).join('')
      + '.dx-m-w-100{display:block!important}.dx-m-hide{display:none!important}}';

    const editor = window.grapesjs.init({
      container: '#gjs', height: '100%', fromElement: false, storageManager: false,
      panels: { defaults: [] },
      blockManager: { appendTo: '#blocks-c' },
      traitManager: { appendTo: '#traits-c' },
      deviceManager: { devices: [{ name:'Desktop', width:'' }, { name:'Mobile', width:'375px' }] },
      plugins: ['grapesjs-preset-newsletter'],
      pluginsOpts: { 'grapesjs-preset-newsletter': { importPlaceholder:'', cellStyle:{ padding:'0' } } },
      canvas: {
        styles: ['data:text/css,' + encodeURIComponent('p{margin:0!important}p+p{margin-top:0.6em!important}@media(max-width:400px){table,tr,td{display:block!important;width:100%!important;box-sizing:border-box!important}img{max-width:100%!important;height:auto!important}}' + MOBILE_CSS)],
      },
      assetManager: {
        uploadFile: handleImageUpload,
        assets: [],
      },
    });
    editor.Panels.getPanels().reset();

    // Lists edit like one text box (Google-Docs style): treat <ul>/<ol> as a single editable text
    // surface (double-click edits the whole list; select across all items), and make <li> items
    // non-interactive so they aren't separate "box-in-a-box" components you can't select across.
    const dc = editor.DomComponents;
    ['ul', 'ol'].forEach(tag => dc.addType(tag, {
      extend: 'text',
      isComponent: el => el.tagName && el.tagName.toLowerCase() === tag,
      model: { defaults: { name: tag === 'ol' ? 'Numbered list' : 'List', droppable: false } },
    }));
    dc.addType('li', {
      isComponent: el => el.tagName === 'LI',
      model: { defaults: { selectable: false, hoverable: false, editable: false, draggable: false, droppable: false, layerable: false } },
    });

    const bm = editor.BlockManager;
    bm.getAll().reset();
    BLOCKS.forEach(b => bm.add(b.id, { label:b.label, category:b.cat, media:b.media, content:b.content }));

    // Load saved design or picked template or blank default
    if (c.design_json) {
      try { editor.loadProjectData(JSON.parse(c.design_json)); } catch {}
    } else if (c._designJson) {
      try { editor.loadProjectData(JSON.parse(c._designJson)); } catch { editor.setComponents(c._templateHtml || TEMPLATES[0].html); }
    } else {
      editor.setComponents(c._templateHtml || TEMPLATES[0].html);
    }
    editor.on('load', () => {
      try {
        editor.Canvas.getBody().style.background = '#eef0f2';
        const iframeDoc = editor.Canvas.getDocument();
        // Drag an image file from Finder onto the email → upload it and drop it into that section.
        const findComp = node => { for (const c of editor.getWrapper().find('*')) { try { if (c.getEl && c.getEl() === node) return c; } catch {} } return null; };
        const isCell = c => { const t = ((c && c.get && c.get('tagName')) || '').toLowerCase(); return t === 'td' || (c.getClasses && c.getClasses().indexOf('dx-section') >= 0); };
        ['dragenter', 'dragover'].forEach(evt => iframeDoc.addEventListener(evt, e => {
          if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }
        }));
        iframeDoc.addEventListener('drop', async e => {
          const files = [...((e.dataTransfer && e.dataTransfer.files) || [])].filter(f => f.type && f.type.startsWith('image/'));
          if (!files.length) return;               // let GrapesJS handle block drags (no files)
          e.preventDefault(); e.stopPropagation();
          let node = e.target, comp = null;
          while (node && node !== iframeDoc.body) { comp = findComp(node); if (comp) break; node = node.parentNode; }
          let container = comp;
          while (container && !isCell(container)) container = container.parent && container.parent();
          for (const file of files) {
            try {
              const b64 = await fileToB64(file);
              const url = await window.api.imageUpload(file.name, b64);
              editor.AssetManager.add([{ src: url, type: 'image', name: file.name }]);
              (container || editor.getWrapper()).append(`<img src="${url}" alt="" style="width:100%;max-width:100%;display:block"/>`);
              if (window.toast) window.toast('Image uploaded & added ✓', 'success');
            } catch (err) { alert('Image upload failed:\n\n' + (err.message || err)); }
          }
        }, true);
      } catch {}
    });
    // Pause undo tracking during text editing — prevents model re-renders that clobber the cursor.
    // Native contenteditable handles caret/selection (Cmd+A, End, click) on its own — don't touch it.
    // rteActive also gates anything that calls editor.getHtml(): that syncs the edited text component
    // back from the DOM and re-renders it, which wipes the user's selection mid-edit.
    let rteActive = false;
    let deferredWork = false;
    editor.on('rte:enable', () => { rteActive = true; try { editor.UndoManager.stop(); } catch {} });
    editor.on('rte:disable', () => {
      rteActive = false;
      try { editor.UndoManager.start(); } catch {}
      if (deferredWork) { deferredWork = false; updateEmailSize(); doAutoSave(); }
    });
    // Prevent blocks dropping INSIDE text components (causes inline placement)
    editor.on('component:mount', c => { try { if (c.get('type') === 'text') c.set('droppable', false); } catch {} });

    // ── Section helpers ───────────────────────────────────────────────────────
    // Template sections are standalone <table>s; a section's editable surface is its lone <td>,
    // but duplicate / move / top-margin must act on the block-level table (cells ignore margins).
    const lc = c => ((c && c.get && c.get('tagName')) || '').toLowerCase();
    const tableOf = td => { let t = td; while (t && lc(t) !== 'table') t = t.parent && t.parent(); return t || null; };
    const tableRows = tbl => {
      const kids = tbl.components();
      const tbody = kids.filter(k => lc(k) === 'tbody')[0];
      return (tbody || tbl).components().filter(k => lc(k) === 'tr');
    };
    // For a lone section cell, the thing to clone/move: the standalone table (single-row section)
    // or just the row (legacy shared table with several rows). Null when it isn't a section cell.
    const sectionTarget = sel => {
      if (lc(sel) !== 'td') return null;
      const row = sel.parent && sel.parent();
      if (!row || lc(row) !== 'tr' || row.components().length !== 1) return null;
      const tbl = tableOf(sel);
      return (tbl && tableRows(tbl).length <= 1) ? tbl : row;
    };
    // The block-level element that honours margin for this section (its table, or a dx-section div).
    const sectionBlock = m => (m.getClasses && m.getClasses().indexOf('dx-section') >= 0) ? m : tableOf(m);

    // Remove empty table shells left behind when a section is deleted: GrapesJS removes the inner
    // <td> but leaves <table><tr></tr></table>, and these accumulate as blank space at the bottom.
    // A table is only treated as empty when it has no visible text and no media, so real sections
    // and partially-filled columns are never touched.
    let cleaning = false;
    const cleanupEmptyTables = () => {
      if (cleaning) return;
      cleaning = true;
      try {
        editor.getWrapper().find('table').forEach(tbl => {
          const node = tbl.getEl && tbl.getEl();
          if (!node) return;
          const hasText = (node.textContent || '').replace(/ /g, '').trim().length > 0;
          const hasMedia = node.querySelector && node.querySelector('img, hr, iframe, video, picture');
          if (!hasText && !hasMedia) tbl.remove();
        });
      } catch {}
      cleaning = false;
    };
    let cleanupScheduled = false;
    editor.on('component:remove', () => {
      if (cleaning || cleanupScheduled) return;
      cleanupScheduled = true;
      setTimeout(() => { cleanupScheduled = false; cleanupEmptyTables(); }, 60);
    });

    // Duplicate button: clone the whole standalone section so duplicates are independent and stack
    // vertically; a multi-row shared table falls back to cloning just the row.
    // Clicking heading/text often selects an inline formatting element (<b>, <span>, <a>…) nested
    // inside the block. Duplicating that inserts it side-by-side; instead climb to the block-level
    // ancestor (h1-h6, p, li…) so the copy lands as a block BELOW.
    const INLINE_TAGS = new Set(['b', 'i', 'u', 's', 'em', 'strong', 'span', 'a', 'font', 'sub', 'sup', 'mark', 'small', 'abbr', 'code', 'br']);
    const blockAncestor = comp => { let c = comp; while (c && INLINE_TAGS.has(lc(c)) && c.parent && c.parent()) c = c.parent(); return c || comp; };
    editor.Commands.add('tlb-clone', {
      run(ed) {
        const sel = ed.getSelected();
        if (!sel) return;
        const base = blockAncestor(sel);
        const target = sectionTarget(base) || base;
        const coll = target.collection;
        if (!coll) return;
        const cloned = target.clone();
        coll.add(cloned, { at: coll.indexOf(target) + 1 });
        const innerTd = cloned.find ? cloned.find('td')[0] : null;
        ed.select(innerTd || cloned);
      }
    });

    // Move/drag button: drag the standalone section (table/row) so the sorter places it vertically
    // between sections instead of beside cells.
    const moveCmd = editor.Commands.get('tlb-move');
    if (moveCmd) {
      const origMoveRun = moveCmd.run.bind(moveCmd);
      moveCmd.run = function (ed, sender) {
        const sel = ed.getSelected();
        if (sel) {
          const base = blockAncestor(sel);
          const target = sectionTarget(base) || (base !== sel ? base : null);
          if (target) ed.select(target);
        }
        return origMoveRun(ed, sender);
      };
    }

    // One-time normalisation: a card-table that holds several single-cell rows (created by older
    // duplicates) can't be separated by margin — split it into one independent table per row so each
    // card is movable/spaceable on its own. Guarded to card-like rows only (styled single cells),
    // so column blocks and plain lists are left untouched. Idempotent (single-row tables are skipped).
    editor.on('load', () => {
      try {
        editor.getWrapper().find('table').forEach(tbl => {
          const rows = tableRows(tbl);
          if (rows.length <= 1) return;
          const cardlike = rows.every(r => {
            const cells = r.components().filter(c => lc(c) === 'td');
            if (cells.length !== 1) return false;
            const s = cells[0].getStyle() || {};
            return !!(s['background-color'] || s['border-radius']);
          });
          if (!cardlike) return;
          const coll = tbl.collection;
          if (!coll) return;
          const baseIdx = coll.indexOf(tbl);
          for (let i = rows.length - 1; i >= 1; i--) {
            const newTbl = tbl.clone();
            tableRows(newTbl).forEach((r, j) => { if (j !== i) r.remove(); });
            coll.add(newTbl, { at: baseIdx + 1 });
          }
          rows.forEach((r, idx) => { if (idx !== 0) r.remove(); });
        });
        cleanupEmptyTables();
      } catch {}
    });

    // Pre-populate asset manager with already-uploaded images
    window.api.imageList().then(imgs => {
      imgs.filter(img => img.url).forEach(img =>
        editor.AssetManager.add([{ src: img.url, type: 'image', name: img.name }])
      );
    }).catch(() => {});

    // ── Auto-save (3 s debounce) ──────────────────────────────────────────────
    let autoTimer = null;
    const doAutoSave = async () => {
      if (rteActive) { deferredWork = true; return; } // would re-render the text being edited
      const subjectVal = el.querySelector('#subject')?.value || '';
      if (!c.id && !subjectVal.trim()) return; // don't persist empty new drafts
      try {
        const savedId = await window.api.campaignSave({
          id: c.id,
          account_id: Number(el.querySelector('#account')?.value || 0),
          audience_id: Number(el.querySelector('#audience')?.value || 0),
          subject: subjectVal,
          subject_b: el.querySelector('#subject-b')?.value || '',
          preheader: el.querySelector('#preheader')?.value || '',
          description: el.querySelector('#description')?.value || '',
          utm_campaign: el.querySelector('#utm')?.value || '',
          scheduled_at: el.querySelector('#scheduled-at')?.value ? el.querySelector('#scheduled-at').value.replace('T', ' ') : null,
          trigger_type: el.querySelector('#welcome-trigger')?.checked ? 'welcome' : null,
          rss_url: el.querySelector('#rss-url')?.value.trim() || null,
          ab_send_winner_hours: Number(el.querySelector('#ab-winner-hours')?.value || 0),
          from_name_override: el.querySelector('#from-name-override')?.value.trim() || null,
          from_email_override: el.querySelector('#from-email-override')?.value.trim() || null,
          design_json: JSON.stringify(editor.getProjectData()),
          html: editor.runCommand('gjs-get-inlined-html'),
        });
        if (!c.id && savedId) c.id = Number(savedId);
        const hint = el.querySelector('#autosave-hint');
        if (hint) { hint.textContent = 'Auto-saved ✓'; hint.classList.add('show'); setTimeout(() => { hint.classList.remove('show'); hint.textContent = ''; }, 2500); }
      } catch {}
    };
    const scheduleAutoSave = () => { clearTimeout(autoTimer); autoTimer = setTimeout(doAutoSave, 3000); };
    const updateWordCount = () => {
      try {
        const txt = editor.getWrapper().getEl()?.innerText || '';
        const words = txt.trim().split(/\s+/).filter(Boolean).length;
        const mins = Math.max(1, Math.round(words / 200));
        const hint = el.querySelector('#wc-hint');
        if (hint) hint.textContent = words > 0 ? `${words} words · ${mins} min read` : '';
      } catch {}
    };
    const updateEmailSize = () => {
      if (rteActive) { deferredWork = true; return; } // would re-render the text being edited
      try {
        const html = editor.runCommand('gjs-get-inlined-html') || '';
        const kb = Math.round(new Blob([html]).size / 1024);
        const hint = el.querySelector('#wc-hint');
        if (hint) {
          const txt = editor.getWrapper().getEl()?.innerText || '';
          const words = txt.trim().split(/\s+/).filter(Boolean).length;
          const mins = Math.max(1, Math.round(words / 200));
          const sizeWarn = kb > 100 ? ` · ⚠ ${kb}kb (over 100kb limit)` : kb > 0 ? ` · ${kb}kb` : '';
          hint.textContent = words > 0 ? `${words} words · ${mins} min read${sizeWarn}` : '';
          hint.style.color = kb > 100 ? '#dc2626' : '';
        }
      } catch {}
    };
    // Debounce the size calc — gjs-get-inlined-html is expensive; running it on every keystroke
    // lags typing and can disturb the RTE cursor.
    let sizeTimer = null;
    const scheduleEmailSize = () => { clearTimeout(sizeTimer); sizeTimer = setTimeout(updateEmailSize, 700); };
    editor.on('change:changesCount', () => { scheduleAutoSave(); scheduleEmailSize(); });
    editor.on('load', updateEmailSize);

    // ── Subject line: char count + UTM slug ───────────────────────────────────
    const subjectEl = el.querySelector('#subject');
    const charCountEl = el.querySelector('#char-count');
    const utmEl = el.querySelector('#utm');

    const updateSubject = () => {
      const len = subjectEl.value.length;
      charCountEl.textContent = len === 0 ? '' : `${len}${len > 60 ? ' · may be cut off' : ''}`;
      charCountEl.title = `${len} characters in the subject line`;
      charCountEl.style.display = len === 0 ? 'none' : '';
      charCountEl.className = 'char-count' + (len > 80 ? ' cc-danger' : len > 60 ? ' cc-warn' : '');
      if (!utmEl.dataset.manual) utmEl.value = slugify(subjectEl.value);
      scheduleAutoSave();
    };
    subjectEl.addEventListener('input', () => { updateSubject(); if (!pop.classList.contains('hidden')) runSpamCheck(); });
    utmEl.addEventListener('input', () => { utmEl.dataset.manual = '1'; });
    if (subjectEl.value) updateSubject();
    if (!c.utm_campaign && c.subject) utmEl.value = slugify(c.subject);

    // ── Emoji picker ──────────────────────────────────────────────────────────
    const emojiBtn = el.querySelector('#emoji-btn');
    const emojiPop = el.querySelector('#emoji-pop');
    if (emojiBtn && emojiPop) {
      // Remember where the caret was — clicking the button blurs the input, which
      // otherwise collapses selectionStart to the end of the value.
      let caret = subjectEl.value.length;
      const trackCaret = () => { caret = subjectEl.selectionStart ?? subjectEl.value.length; };
      ['keyup', 'click', 'focus', 'select'].forEach(ev => subjectEl.addEventListener(ev, trackCaret));

      EMOJI_GROUPS.forEach(([label, list]) => {
        const head = document.createElement('div');
        head.className = 'emoji-group';
        head.textContent = label;
        emojiPop.appendChild(head);
        const grid = document.createElement('div');
        grid.className = 'emoji-grid';
        list.forEach(ch => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'emoji-cell';
          b.textContent = ch;
          b.title = ch;
          b.onclick = () => {
            const v = subjectEl.value;
            const at = Math.min(caret, v.length);
            subjectEl.value = v.slice(0, at) + ch + v.slice(at);
            caret = at + ch.length;
            subjectEl.focus();
            subjectEl.setSelectionRange(caret, caret);
            subjectEl.dispatchEvent(new Event('input', { bubbles: true }));
          };
          grid.appendChild(b);
        });
        emojiPop.appendChild(grid);
      });

      const closeEmoji = () => { emojiPop.classList.add('hidden'); emojiBtn.classList.remove('on'); };
      emojiBtn.onclick = e => {
        e.stopPropagation();
        trackCaret();
        emojiPop.classList.toggle('hidden');
        emojiBtn.classList.toggle('on', !emojiPop.classList.contains('hidden'));
      };
      emojiPop.addEventListener('click', e => e.stopPropagation());
      document.addEventListener('click', () => { if (!emojiPop.classList.contains('hidden')) closeEmoji(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') closeEmoji(); });
    }

    // ── Inbox preview (live subject + preheader simulation) ───────────────────
    const updateInboxPreview = () => {
      const subj = subjectEl.value || '';
      const pre = el.querySelector('#preheader')?.value || '';
      const subjEl = el.querySelector('#ipv-subject');
      const preEl = el.querySelector('#ipv-pre');
      if (subjEl) subjEl.textContent = subj || 'Subject line';
      if (preEl) preEl.textContent = pre || 'Preview text…';
    };
    subjectEl.addEventListener('input', updateInboxPreview);
    const preEl = el.querySelector('#preheader');
    const preCount = el.querySelector('#pre-count');
    const updatePreCount = () => {
      if (!preEl || !preCount) return;
      const n = preEl.value.length;
      preCount.textContent = n === 0 ? '' : n <= 90 ? n + '/90' : n + ' chars — may be truncated';
      preCount.style.color = n > 90 ? '#ef4444' : '#86868b';
    };
    preEl?.addEventListener('input', () => { updateInboxPreview(); updatePreCount(); });
    // Auto-suggest preheader from email body text when field is empty
    subjectEl.addEventListener('blur', () => {
      if (!preEl || preEl.value.trim()) return;
      try {
        const bodyText = editor.getWrapper().getEl().innerText.replace(/\s+/g,' ').trim();
        if (bodyText.length > 10) {
          preEl.value = bodyText.slice(0, 120);
          updateInboxPreview(); updatePreCount();
        }
      } catch {}
    });
    updateInboxPreview(); updatePreCount();

    // ── Merge tag chips below subject ─────────────────────────────────────────
    const DEFAULT_MERGE = ['first_name', 'surname', 'email', 'archive_url', 'resubscribe_url'];
    function buildMergeChips() {
      const aud = audiences.find(a => a.id == el.querySelector('#audience')?.value);
      const customKeys = aud ? JSON.parse(aud.fields_json || '[]').map(f => f.key).filter(k => k && !DEFAULT_MERGE.includes(k)) : [];
      const allKeys = [...DEFAULT_MERGE, ...customKeys];
      const bar = el.querySelector('#merge-chips');
      if (!bar) return;
      bar.innerHTML = allKeys.map(k => `<button type="button" class="merge-chip" data-tag="{{${k}}}">{{${k}}}</button>`).join('');
      bar.querySelectorAll('.merge-chip').forEach(b => b.onclick = () => {
        const pos = subjectEl.selectionStart;
        const val = subjectEl.value;
        subjectEl.value = val.slice(0, pos) + b.dataset.tag + val.slice(pos);
        subjectEl.setSelectionRange(pos + b.dataset.tag.length, pos + b.dataset.tag.length);
        subjectEl.focus();
        updateSubject();
      });
    }
    // Insert chips container after the subject wrap
    const subjectWrap = el.querySelector('.ed-subject-wrap');
    if (subjectWrap) {
      const chipsDiv = document.createElement('div');
      chipsDiv.id = 'merge-chips';
      chipsDiv.className = 'merge-chips';
      chipsDiv.title = 'Click to insert. Use {{first_name|there}} for fallback. In HTML body: {{#if tag:premium}}VIP content{{/if}} or {{#unless tag:free}}...{{/unless}} for tag-based conditional blocks.';
      // Inline styles so the floating popover renders correctly regardless of stylesheet caching
      chipsDiv.style.cssText = 'display:none;position:absolute;top:calc(100% + 6px);left:0;z-index:200;flex-wrap:wrap;gap:4px;padding:8px;max-width:520px;background:#fff;border:1px solid #e6e6e9;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.16)';
      subjectWrap.appendChild(chipsDiv);
      subjectEl.addEventListener('focus', () => { buildMergeChips(); chipsDiv.style.display = 'flex'; });
      subjectEl.addEventListener('blur', () => { setTimeout(() => { chipsDiv.style.display = 'none'; }, 200); });
    }
    el.querySelector('#audience').addEventListener('change', buildMergeChips);

    // ── Preview overlay ────────────────────────────────────────────────────────
    let pvContacts = null; // lazy-loaded contact list for picker
    const refreshPreview = async () => {
      el.querySelector('#pv-frame').srcdoc = '<p style="font-family:sans-serif;color:#999;padding:30px">Loading…</p>';
      const html = editor.runCommand('gjs-get-inlined-html');
      const audienceId = Number(el.querySelector('#audience')?.value || 0);
      const contactId = Number(el.querySelector('#pv-contact')?.value || 0) || undefined;
      const result = await window.api.previewContent(audienceId, html, subjectEl.value, contactId);
      el.querySelector('#pv-subject').textContent = result.subject || '(no subject)';
      el.querySelector('#pv-frame').srcdoc = result.html || '<p style="font-family:sans-serif;color:#999;padding:30px">No content.</p>';
    };
    el.querySelector('#browser-preview-btn').onclick = async () => {
      if (!c.id) { window.toast && window.toast('Save the campaign first', 'warn'); return; }
      const btn = el.querySelector('#browser-preview-btn');
      btn.style.opacity = '.5';
      const r = await window.api.campaignPreviewInBrowser(c.id);
      btn.style.opacity = '';
      if (!r.ok) window.toast && window.toast('Preview failed: ' + r.error, 'error');
    };
    el.querySelector('#preview-btn').onclick = async () => {
      const overlay = el.querySelector('#preview-overlay');
      overlay.classList.remove('hidden');
      const audienceId = Number(el.querySelector('#audience')?.value || 0);
      if (!pvContacts && audienceId) {
        pvContacts = await window.api.contactsPreviewList(audienceId);
        const sel = el.querySelector('#pv-contact');
        if (sel && pvContacts.length) {
          sel.innerHTML = '<option value="">First subscribed contact</option>'
            + pvContacts.map(ct => `<option value="${ct.id}">${ct.name} &lt;${ct.email}&gt;</option>`).join('');
          sel.onchange = refreshPreview;
          const pvPrev = el.querySelector('#pv-prev'), pvNext = el.querySelector('#pv-next');
          if (pvPrev) pvPrev.onclick = () => { if (sel.selectedIndex > 0) { sel.selectedIndex--; refreshPreview(); } };
          if (pvNext) pvNext.onclick = () => { if (sel.selectedIndex < sel.options.length - 1) { sel.selectedIndex++; refreshPreview(); } };
        }
      }
      refreshPreview();
    };
    el.querySelector('#pv-close').onclick = () => el.querySelector('#preview-overlay').classList.add('hidden');
    let pvDarkMode = false;
    el.querySelector('#pv-dark').onclick = () => {
      pvDarkMode = !pvDarkMode;
      const wrap = el.querySelector('#pv-wrap');
      const btn = el.querySelector('#pv-dark');
      wrap.style.background = pvDarkMode ? '#1c1c1e' : '';
      btn.style.background = pvDarkMode ? '#3a3a3c' : '';
      btn.style.color = pvDarkMode ? '#fff' : '';
    };
    el.querySelectorAll('[data-pdev]').forEach(b => b.onclick = () => {
      const frame = el.querySelector('#pv-frame');
      const isMobile = b.dataset.pdev === '375px';
      frame.style.width = isMobile ? '375px' : '100%';
      frame.style.maxWidth = isMobile ? '375px' : '';
      el.querySelectorAll('[data-pdev]').forEach(x => x.classList.toggle('active', x === b));
    });

    // ── Raw HTML editor mode (CodeMirror) ──────────────────────────────────────
    let cm = null;
    const htmlOverlay = el.querySelector('#html-overlay');
    el.querySelector('#html-mode').onclick = () => {
      htmlOverlay.classList.remove('hidden');
      const raw = editor.runCommand('gjs-get-inlined-html');
      if (!cm) {
        const wrap = el.querySelector('#html-cm-wrap');
        cm = window.CodeMirror(wrap, {
          value: raw, mode: 'htmlmixed', lineNumbers: true, lineWrapping: true,
          theme: 'default', tabSize: 2, indentWithTabs: false,
        });
      } else {
        cm.setValue(raw);
      }
      setTimeout(() => cm.refresh(), 50);
    };
    el.querySelector('#html-discard').onclick = () => htmlOverlay.classList.add('hidden');
    el.querySelector('#export-html').onclick = () => {
      const html = editor.runCommand('gjs-get-inlined-html');
      const slug = (c.subject || 'email').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
      const blob = new Blob([html], { type: 'text/html' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${slug}.html` });
      a.click(); URL.revokeObjectURL(a.href);
    };
    el.querySelector('#html-apply').onclick = () => {
      const html = cm ? cm.getValue() : '';
      if (html.trim()) editor.setComponents(html);
      htmlOverlay.classList.add('hidden');
      scheduleAutoSave();
    };
    el.querySelector('#save-tmpl').onclick = async () => {
      const name = prompt('Template name (shown in the new campaign picker):', subjectEl.value || 'My template');
      if (!name) return;
      const btn = el.querySelector('#save-tmpl');
      btn['inner' + 'HTML'] = TB.check; btn.disabled = true;
      await window.api.templateSave({
        name,
        description: el.querySelector('#description')?.value || '',
        html: editor.runCommand('gjs-get-inlined-html'),
        design_json: JSON.stringify(editor.getProjectData()),
      });
      if (window.toast) window.toast(`Template "${name}" saved`, 'success');
      setTimeout(() => { btn['inner' + 'HTML'] = TB.template; btn.disabled = false; }, 1500);
    };

    // ── Pane switching ─────────────────────────────────────────────────────────
    const paneBlocks = el.querySelector('#pane-blocks'), paneEdit = el.querySelector('#pane-edit');
    const showEdit = on => { paneBlocks.classList.toggle('hidden', on); paneEdit.classList.toggle('hidden', !on); };

    // ── Mini controls helpers ──────────────────────────────────────────────────
    const FONTS = [
      ['Arial, Helvetica, sans-serif','Arial'], ['Helvetica, Arial, sans-serif','Helvetica'],
      ['Georgia, serif','Georgia'], ['"Times New Roman", Times, serif','Times New Roman'],
      ['"Trebuchet MS", Helvetica, sans-serif','Trebuchet MS'], ['Verdana, Geneva, sans-serif','Verdana'],
      ['Tahoma, Geneva, sans-serif','Tahoma'], ['"Courier New", Courier, monospace','Courier New'],
    ];
    const rgbToHex = c => {
      if (!c) return null; if (c[0] === '#') return c;
      const m = c.match(/\d+/g); if (!m) return null;
      return '#' + m.slice(0,3).map(x => (+x).toString(16).padStart(2,'0')).join('');
    };
    const num = (v, d) => { const n = parseInt(v); return isNaN(n) ? d : n; };
    const esc2 = s => String(s||'').replace(/"/g,'&quot;');
    const colorRow = (lbl, prop, val) => { const h = val || '#000000'; return `<label class="msr"><span>${lbl}</span><span style="display:flex;align-items:center;gap:6px"><input type="color" data-style="${prop}" value="${h}" style="width:32px;height:26px;padding:1px;border:1px solid #d8d8db;border-radius:5px;cursor:pointer"><input type="text" data-hex="${prop}" value="${h}" spellcheck="false" maxlength="7" style="width:76px;padding:4px 6px;border:1px solid #d8d8db;border-radius:5px;font-family:ui-monospace,Menlo,monospace;font-size:12px"></span></label>`; };
    const rangeRow = (lbl, prop, val, min, max, unit='px') => `<label class="msr"><span>${lbl}</span><input type="range" data-style="${prop}" data-unit="${unit}" min="${min}" max="${max}" value="${val}"><b data-val="${prop}">${val}${unit}</b></label>`;
    const selectRow = (lbl, prop, val, opts) => `<label class="msr"><span>${lbl}</span><select data-style="${prop}">${opts.map(o=>`<option${val===o?' selected':''}>${o}</option>`).join('')}</select></label>`;
    const fontRow = sty => `<label class="msr"><span>Font</span><select data-style="font-family">${FONTS.map(f=>`<option value="${f[0]}"${(sty['font-family']||'').includes(f[1])?' selected':''}>${f[1]}</option>`).join('')}</select></label>`;
    const alignIco = d => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${d}"/></svg>`;
    const alignRow = `<div class="msr"><span>Align</span><div class="mc-align"><button data-a="left" title="Left">${alignIco('M4 6h16M4 12h10M4 18h16')}</button><button data-a="center" title="Center">${alignIco('M4 6h16M7 12h10M4 18h16')}</button><button data-a="right" title="Right">${alignIco('M4 6h16M10 12h10M4 18h16')}</button></div></div>`;
    const urlRow = (id, lbl, val, ph='https://') => `<label class="msr msr-col"><span>${lbl}</span><input type="text" id="${id}" value="${esc2(val)}" placeholder="${ph}" class="msr-url"/></label>`;
    const lhRow = (cur) => {
      const v=[['1','1.0 — compact'],['1.2','1.2'],['1.4','1.4'],['1.6','1.6 — comfortable'],['1.8','1.8'],['2','2.0 — spacious'],['2.5','2.5 — loose']];
      return '<label class="msr"><span>Line height</span><select data-style="line-height">' + v.map(([val,lbl]) => `<option value="${val}"${String(cur||'1.6')===val?' selected':''}>${lbl}</option>`).join('') + '</select></label>';
    };
    const shadowRow = (cur) => {
      const o=[['none','None'],
        ['0 2px 8px rgba(0,0,0,0.08)','All round — subtle'],
        ['0 4px 16px rgba(0,0,0,0.14)','All round — medium'],
        ['0 8px 32px rgba(0,0,0,0.22)','All round — strong'],
        ['0 6px 8px -6px rgba(0,0,0,0.30)','Underneath — subtle'],
        ['0 10px 14px -8px rgba(0,0,0,0.40)','Underneath — medium'],
        ['0 16px 20px -10px rgba(0,0,0,0.50)','Underneath — strong']];
      return '<label class="msr"><span>Shadow</span><select data-style="box-shadow">' + o.map(([v,l]) => `<option value="${v}"${(cur||'none')===v?' selected':''}>${l}</option>`).join('') + '</select></label>';
    };
    // ── Four-sided padding control ────────────────────────────────────────────
    // Reads whatever's there (shorthand or longhands) and always writes longhands.
    const padSides = (sty) => {
      const px = v => { const n = parseInt(v); return isNaN(n) ? null : n; };
      let t = px(sty['padding-top']), r = px(sty['padding-right']),
          b = px(sty['padding-bottom']), l = px(sty['padding-left']);
      if (t === null || r === null || b === null || l === null) {
        const p = String(sty.padding || '').trim().split(/\s+/).map(px).filter(v => v !== null);
        const sh = p.length === 1 ? [p[0], p[0], p[0], p[0]]
                 : p.length === 2 ? [p[0], p[1], p[0], p[1]]
                 : p.length === 3 ? [p[0], p[1], p[2], p[1]]
                 : p.length >= 4  ? [p[0], p[1], p[2], p[3]]
                 : [null, null, null, null];
        if (t === null) t = sh[0];
        if (r === null) r = sh[1];
        if (b === null) b = sh[2];
        if (l === null) l = sh[3];
      }
      const d = v => (v === null || v === undefined ? 8 : v);
      return { top: d(t), right: d(r), bottom: d(b), left: d(l) };
    };
    const PAD_ICO = {
      top: 'M12 19V5M6 11l6-6 6 6', right: 'M5 12h14M13 6l6 6-6 6',
      bottom: 'M12 5v14M6 13l6 6 6-6', left: 'M19 12H5M11 6l-6 6 6 6',
    };
    const padCard = (sty) => {
      const p = padSides(sty);
      const ico = d => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
      const row = (k, lbl) => `<label class="pad-row" title="${lbl} padding"><span class="pad-ico">${ico(PAD_ICO[k])}</span>`
        + `<input type="range" data-pad="${k}" min="0" max="60" value="${p[k]}"><b data-padv="${k}">${p[k]}</b></label>`;
      const chain = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 12h6M10.5 8.5H8a3.5 3.5 0 0 0 0 7h2.5M13.5 8.5H16a3.5 3.5 0 0 1 0 7h-2.5"/></svg>';
      return '<div class="pad-card"><div class="pad-head"><span class="pad-title">Padding</span>'
        + '<div class="pad-preview"><div class="pad-preview-in"></div></div>'
        + `<button type="button" class="pad-link" id="pad-link" title="Link all four sides">${chain}</button></div>`
        + row('top', 'Top') + row('right', 'Right') + row('bottom', 'Bottom') + row('left', 'Left') + '</div>';
    };

    // Mobile-responsive class helpers — generates dx-m-fs-* / dx-m-w-* classes applied via CSS media queries
    const MOB_SIZES = [12,14,16,18,20,22,24,26,28,30,32,36,40,48];
    const MOB_WIDTHS = ['100','75','50','33','25'];
    const mobFsRow = (cls) => {
      const cur = MOB_SIZES.find(n => cls.includes(`dx-m-fs-${n}`)) || '';
      return `<div class="msr-section-head">&#128241; Mobile</div><label class="msr"><span>Font size on mobile</span><select id="mob-fs"><option value="">Same as desktop</option>${MOB_SIZES.map(n=>`<option value="${n}"${cur==n?' selected':''}>${n}px</option>`).join('')}</select></label>`;
    };
    const mobWRow = (cls) => {
      const cur = MOB_WIDTHS.find(w => cls.includes(`dx-m-w-${w}`)) || '';
      return `<div class="msr-section-head">&#128241; Mobile</div><label class="msr"><span>Width on mobile</span><select id="mob-w"><option value="">Same as desktop</option>${MOB_WIDTHS.map(w=>`<option value="${w}"${cur==w?' selected':''}>${w}%</option>`).join('')}</select></label>
      <label class="msr"><span>Hide on mobile</span><input type="checkbox" id="mob-hide" ${cls.includes('dx-m-hide')?'checked':''}/></label>`;
    };

    // ── Per-block-type style panel ─────────────────────────────────────────────
    const miniControls = m => {
      const box = el.querySelector('#mini'); if (!box) return;
      const sty = m.getStyle() || {};
      const tag = (m.get('tagName') || '').toLowerCase();
      const node = m.getEl && m.getEl();
      const cls = (node && node.className) || '';
      const isImg = m.is && m.is('image');
      const isLink = (m.is && m.is('link')) || tag === 'a';
      const isVideo = cls.includes('dx-video');
      let kind, html;

      const mCls = (m.getClasses ? m.getClasses() : []).join(' ');
      if (isVideo) {
        kind = 'video';
        const linkEl = node && node.querySelector('.dx-video-link');
        const thumbEl = node && node.querySelector('.dx-video-thumb');
        const curUrl = linkEl ? (linkEl.getAttribute('href') || '') : '';
        const curThumb = thumbEl ? (thumbEl.getAttribute('src') || '') : '';
        html = urlRow('vid-url','Video URL (YouTube, Vimeo, or any link)', curUrl, 'https://www.youtube.com/watch?v=…')
          + urlRow('vid-thumb','Thumbnail image URL (auto-fills for YouTube)', curThumb, 'https://img.youtube.com/vi/…')
          + `<p class="msr-hint">Paste a YouTube URL above — thumbnail fills in automatically.</p>`;
      } else if (isImg) {
        kind = 'img';
        const imgAttrs = m.getAttributes ? m.getAttributes() : {};
        const src = imgAttrs.src || (node ? node.getAttribute('src') : '') || '';
        const isDataUri = src.startsWith('data:');
        html = (isDataUri
          ? `<div class="msr-warn">&#9888; Gmail blocks base64 images. Upload the image or paste a hosted URL below.</div>`
          : '')
          + `<label class="msr-col" style="margin-bottom:8px;cursor:pointer"><span style="display:block;text-align:center;padding:9px;background:#2563eb;color:#fff;border-radius:8px;font-size:13px;font-weight:600">&#8679; Upload an image</span><input type="file" id="img-upload" accept="image/*" style="display:none"/></label>`
          + urlRow('img-src', 'Or paste an image URL', isDataUri ? '' : src, 'https://your-site.com/photo.jpg')
          + (src ? `<button id="img-crop" type="button" style="width:100%;margin:8px 0;padding:9px;border:1px solid #d8d8db;background:#fff;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer">&#9986; Crop image</button>` : '')
          + rangeRow('Width','width', num(sty.width,100), 20, 100, '%')
          + rangeRow('Corner radius','border-radius', num(sty['border-radius'],0), 0, 50)
          + shadowRow(sty['box-shadow'])
          + alignRow
          + mobWRow(mCls);
      } else if (tag === 'hr') {
        kind = 'hr';
        html = colorRow('Line colour','border-top-color', rgbToHex(sty['border-top-color'])||'#cccccc')
          + rangeRow('Thickness','border-top-width', num(sty['border-top-width'],1), 1, 12)
          + selectRow('Style','border-top-style', sty['border-top-style']||'solid', ['solid','dashed','dotted'])
          + rangeRow('Width','width', num(sty.width,100), 20, 100, '%')
          + rangeRow('Spacing','margin-top', num(sty['margin-top'],14), 0, 60);
      } else if (isLink) {
        kind = 'link';
        const href = (m.getAttributes ? m.getAttributes().href : '') || '';
        html = urlRow('link-href', 'Button URL', href)
          + colorRow('Button colour','background-color', rgbToHex(sty['background-color'])||'#1d1d1f')
          + colorRow('Text colour','color', rgbToHex(sty.color)||'#ffffff')
          + rangeRow('Text size','font-size', num(sty['font-size'],15), 11, 28)
          + rangeRow('Roundness','border-radius', num(sty['border-radius'],8), 0, 30)
          + shadowRow(sty['box-shadow'])
          + alignRow;
      } else if (cls.includes('dx-spacer')) {
        kind = 'spacer';
        html = rangeRow('Height','height', num(sty.height,28), 0, 160);
      } else if (tag === 'td' || cls.includes('dx-section')) {
        kind = 'col';
        const blk = sectionBlock(m);
        const blkSty = (blk && blk.getStyle && blk.getStyle()) || {};
        const spaceAbove = parseInt(blkSty['margin-top']) || 0;
        html = `<label class="msr"><span>Space above</span><input type="range" id="sec-space" min="0" max="80" value="${spaceAbove}"><b id="sec-space-val">${spaceAbove}px</b></label>`
          + padCard(sty)
          + colorRow('Background','background-color', rgbToHex(sty['background-color'])||'#ffffff')
          + rangeRow('Corner radius','border-radius', num(sty['border-radius'],0), 0, 30)
          + shadowRow(sty['box-shadow']);
      } else {
        kind = 'text';
        html = fontRow(sty)
          + colorRow('Text colour','color', rgbToHex(sty.color)||'#1d1d1f')
          + colorRow('Background','background-color', rgbToHex(sty['background-color'])||'#ffffff')
          + rangeRow('Size','font-size', num(sty['font-size'],16), 11, 48)
          + lhRow(sty['line-height'])
          + alignRow
          + mobFsRow(mCls)
          + '<div style="margin-top:10px;padding-top:10px;border-top:1px solid #e6e6e9;font-size:10px;font-weight:600;color:#86868b;text-transform:uppercase;letter-spacing:.5px">Merge tags <span style="font-weight:400;text-transform:none">(click to copy)</span></div><div id="mini-merge-row" style="display:flex;flex-wrap:wrap;gap:3px;padding:4px 0 2px"></div>';
      }
      box.innerHTML = html;

      // ── Special URL inputs ──────────────────────────────────────────────────
      if (kind === 'video') {
        const urlInp = box.querySelector('#vid-url');
        const thumbInp = box.querySelector('#vid-thumb');
        const updateVideo = () => {
          const url = urlInp.value;
          const id = ytId(url);
          if (id && !thumbInp.dataset.manual) thumbInp.value = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
          const link = m.find('.dx-video-link')[0] || m.find('a')[0];
          const img = m.find('.dx-video-thumb')[0] || m.find('img')[0];
          if (link) link.addAttributes({ href: url });
          if (img && thumbInp.value) img.addAttributes({ src: thumbInp.value });
        };
        urlInp.addEventListener('input', updateVideo);
        thumbInp.addEventListener('input', () => { thumbInp.dataset.manual = '1'; updateVideo(); });
        return; // no generic style controls for video
      }
      if (kind === 'img') {
        box.querySelector('#img-src')?.addEventListener('change', e => m.addAttributes({ src: e.target.value }));
        box.querySelector('#img-upload')?.addEventListener('change', ev => { handleImageUpload(ev); ev.target.value = ''; });
        box.querySelector('#img-crop')?.addEventListener('click', () => openCropper(m));
      }
      if (kind === 'link') {
        box.querySelector('#link-href')?.addEventListener('change', e => m.addAttributes({ href: e.target.value }));
      }
      if (kind === 'col') {
        const blk = sectionBlock(m);
        const spaceInp = box.querySelector('#sec-space');
        if (spaceInp && blk) {
          const applySpace = () => {
            blk.addStyle({ 'margin-top': spaceInp.value + 'px' });
            const lab = box.querySelector('#sec-space-val'); if (lab) lab.textContent = spaceInp.value + 'px';
          };
          spaceInp.oninput = applySpace; spaceInp.onchange = applySpace;
        }

        // Four-sided padding: sliders write longhands and drop any shorthand,
        // so one side can never be overwritten by a stale `padding:` rule.
        const padInputs = [...box.querySelectorAll('[data-pad]')];
        const linkBtn = box.querySelector('#pad-link');
        const preview = box.querySelector('.pad-preview-in');
        if (padInputs.length) {
          let linked = padInputs.every(i => i.value === padInputs[0].value);
          const paintPreview = () => {
            if (!preview) return;
            const v = k => Number(padInputs.find(i => i.dataset.pad === k).value);
            preview.style.top = (v('top') / 60) * 13 + 'px';
            preview.style.bottom = (v('bottom') / 60) * 13 + 'px';
            preview.style.left = (v('left') / 60) * 18 + 'px';
            preview.style.right = (v('right') / 60) * 18 + 'px';
          };
          const applyPad = () => {
            const next = Object.assign({}, m.getStyle() || {});
            delete next.padding;
            padInputs.forEach(i => {
              next['padding-' + i.dataset.pad] = i.value + 'px';
              const lab = box.querySelector(`[data-padv="${i.dataset.pad}"]`);
              if (lab) lab.textContent = i.value;
            });
            m.setStyle(next);
            paintPreview();
          };
          padInputs.forEach(inp => {
            const onInput = () => {
              if (linked) padInputs.forEach(o => { o.value = inp.value; });
              applyPad();
            };
            inp.oninput = onInput; inp.onchange = onInput;
          });
          if (linkBtn) {
            linkBtn.classList.toggle('on', linked);
            linkBtn.onclick = () => {
              linked = !linked;
              linkBtn.classList.toggle('on', linked);
              if (linked) {
                const t = padInputs.find(i => i.dataset.pad === 'top').value;
                padInputs.forEach(o => { o.value = t; });
                applyPad();
              }
            };
          }
          paintPreview();
        }
      }

      // ── Generic style controls ──────────────────────────────────────────────
      if (kind === 'text') {
        const miniMergeRow = box.querySelector('#mini-merge-row');
        if (miniMergeRow) {
          const baseKeys = ['first_name','surname','email'];
          const aud = audiences.find(a => a.id == el.querySelector('#audience')?.value);
          const customKeys = aud ? JSON.parse(aud.fields_json || '[]').map(f => f.key).filter(k => k && !baseKeys.includes(k)) : [];
          [...baseKeys, ...customKeys].forEach(k => {
            const chip = document.createElement('button');
            chip.type = 'button'; chip.className = 'merge-chip'; chip.title = 'Click to copy then paste into text';
            chip.textContent = '{{' + k + '}}';
            chip.onclick = () => navigator.clipboard.writeText('{{' + k + '}}').then(() => {
              const orig = chip.textContent; chip.textContent = '✓ Copied';
              setTimeout(() => { chip.textContent = orig; }, 1200);
            });
            miniMergeRow.appendChild(chip);
          });
        }
      }
      box.querySelectorAll('[data-style]').forEach(inp => {
        const apply = () => {
          const u = inp.dataset.unit || (inp.type === 'range' ? 'px' : '');
          m.addStyle({ [inp.dataset.style]: inp.value + u });
          const lab = box.querySelector(`[data-val="${inp.dataset.style}"]`);
          if (lab) lab.textContent = inp.value + u;
          if (inp.dataset.style === 'margin-top') m.addStyle({ 'margin-bottom': inp.value + u });
        };
        inp.oninput = apply; inp.onchange = apply;
      });
      // Hex text field paired with each colour swatch — type/read exact hex codes.
      box.querySelectorAll('[data-hex]').forEach(hexInp => {
        const prop = hexInp.dataset.hex;
        const swatch = box.querySelector(`input[type=color][data-style="${prop}"]`);
        const applyHex = () => {
          let v = hexInp.value.trim().toLowerCase();
          if (v && v[0] !== '#') v = '#' + v;
          if (/^#[0-9a-f]{3}$/.test(v)) v = '#' + v.slice(1).split('').map(c => c + c).join('');
          if (!/^#[0-9a-f]{6}$/.test(v)) { hexInp.value = swatch ? swatch.value : hexInp.value; return; }
          hexInp.value = v;
          if (swatch) swatch.value = v;
          m.addStyle({ [prop]: v });
        };
        hexInp.addEventListener('change', applyHex);
        hexInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyHex(); hexInp.blur(); } });
        if (swatch) swatch.addEventListener('input', () => { hexInp.value = swatch.value; });
      });
      box.querySelectorAll('.mc-align button').forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (kind === 'img') m.addStyle({ display:'block', 'margin-left':a==='left'?'0':'auto', 'margin-right':a==='right'?'0':'auto' });
        else if (kind === 'link') { const p = m.parent && m.parent(); if (p) p.addStyle({ 'text-align': a }); }
        else m.addStyle({ 'text-align': a });
      });
      // ── Mobile class controls ───────────────────────────────────────────────
      const applyMobCls = (prefix, val) => {
        if (!m.getClasses) return;
        // remove all existing classes for this prefix
        (m.getClasses() || []).filter(c => c.startsWith(prefix)).forEach(c => m.removeClass(c));
        if (val) m.addClass(`${prefix}${val}`);
      };
      const mobFsSel = box.querySelector('#mob-fs');
      if (mobFsSel) mobFsSel.onchange = () => applyMobCls('dx-m-fs-', mobFsSel.value);
      const mobWSel = box.querySelector('#mob-w');
      if (mobWSel) mobWSel.onchange = () => applyMobCls('dx-m-w-', mobWSel.value);
      const mobHide = box.querySelector('#mob-hide');
      if (mobHide) mobHide.onchange = () => {
        if (mobHide.checked) m.addClass('dx-m-hide'); else m.removeClass('dx-m-hide');
      };
    };

    editor.on('component:selected', m => {
      const tr = m.get('traits');
      ['id','title'].forEach(n => { const t = tr.where({ name:n })[0]; if (t) tr.remove(t); });
      el.querySelector('#edit-title').textContent =
        ({ text:'Text', image:'Image', link:'Button', video:'Video' }[m && m.get && m.get('type')]) || 'Block settings';
      miniControls(m);
      showEdit(true);
    });
    editor.on('component:deselected', () => { if (!editor.getSelected()) showEdit(false); });
    el.querySelector('#backblocks').onclick = () => { editor.select(); showEdit(false); };

    // Device toggle (only targets [data-dev], not [data-pdev])
    el.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => {
      editor.setDevice(b.dataset.dev);
      el.querySelectorAll('[data-dev]').forEach(x => x.classList.toggle('active', x === b));
    });
    el.querySelector('#undo').onclick = () => editor.runCommand('core:undo');
    el.querySelector('#redo').onclick = () => editor.runCommand('core:redo');

    // Settings popover
    const pop = el.querySelector('#pop');
    const runSpamCheck = () => {
      const area = el.querySelector('#spam-score-area'); if (!area) return;
      const subject = subjectEl.value.trim();
      const html = editor.runCommand('gjs-get-inlined-html') || '';
      const issues = [];
      if (!subject) issues.push({ level:'error', msg:'Subject is empty' });
      if (/!{2,}/.test(subject)) issues.push({ level:'warn', msg:'Multiple !! in subject' });
      if (/\bfree\b|\bguaranteed\b|\burgent\b|\bprize\b|\bcongratulations\b/i.test(subject)) issues.push({ level:'warn', msg:'Spam-flagged word in subject' });
      if (subject === subject.toUpperCase() && subject.length > 4) issues.push({ level:'warn', msg:'Subject is ALL CAPS' });
      if (html && /src="data:/i.test(html)) issues.push({ level:'error', msg:'Base64 images will be blocked by email clients — use the Image block and drag in an image file to upload it, or paste a hosted URL' });
      if (html && (html.match(/<a\s/gi)||[]).length > 8) issues.push({ level:'warn', msg:'Many links (>8) may reduce deliverability' });
      const score = Math.max(0, 100 - issues.filter(i=>i.level==='error').length*30 - issues.filter(i=>i.level==='warn').length*15);
      const color = score >= 90 ? '#22c55e' : score >= 70 ? '#eab308' : '#ef4444';
      area.style.display = 'block';
      area.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:${issues.length?'8':'0'}px">
        <div style="font-size:20px;font-weight:700;color:${color}">${score}</div>
        <div style="flex:1"><div style="height:6px;background:#e5e7eb;border-radius:3px"><div style="height:100%;width:${score}%;background:${color};border-radius:3px"></div></div></div>
        <span style="font-family:Arial,sans-serif;font-size:11px;color:${color};font-weight:600">Deliverability score</span></div>
        ${issues.map(i=>`<div style="font-family:Arial,sans-serif;font-size:12px;color:${i.level==='error'?'#dc2626':'#d97706'};margin-bottom:2px">${i.level==='error'?'✗':'⚠'} ${i.msg}</div>`).join('')}`;
    };
    el.querySelector('#gear').onclick = () => { pop.classList.toggle('hidden'); if (!pop.classList.contains('hidden')) runSpamCheck(); };

    // Merge tags
    const DEFAULTS = [['first_name','First name'], ['surname','Surname'], ['email','Email address']];
    const refreshTags = () => {
      const a = audiences.find(x => x.id == el.querySelector('#audience').value);
      const custom = (a ? JSON.parse(a.fields_json || '[]') : []).filter(f => !DEFAULTS.some(d => d[0] === f.key));
      el.querySelector('#mergetag').innerHTML = '<option value="">Choose field…</option>'
        + [...DEFAULTS, ...custom.map(f=>[f.key,f.label])].map(([k,l])=>`<option value="{{${k}}}">${l}</option>`).join('');
    };
    refreshTags();
    el.querySelector('#audience').onchange = refreshTags;
    el.querySelector('#mergetag').onchange = e => {
      if (!e.target.value) return;
      const sel = editor.getSelected();
      if (sel && sel.is && sel.is('text')) sel.append(e.target.value);
      else editor.getWrapper().append(`<div style="padding:6px 0;font-family:Arial,sans-serif">${e.target.value}</div>`);
      e.target.value = '';
    };

    // Back / Save / Send
    el.querySelector('#back').onclick = () => { clearTimeout(autoTimer); ctx.params = {}; mount(el, ctx); };
    el.querySelector('#send-btn').onclick = async () => {
      // Pre-flight checks before navigating to send
      const subject = subjectEl.value.trim();
      const preheader = el.querySelector('#preheader').value.trim();
      const audienceId = Number(el.querySelector('#audience').value);
      const accountId = Number(el.querySelector('#account').value);
      const warnings = [];
      if (!subject) warnings.push({ level:'error', msg:'Subject line is empty — recipients will see a blank subject.' });
      if (!accountId) warnings.push({ level:'error', msg:'No email account selected. Set up a sending account in Settings.' });
      if (!audienceId) warnings.push({ level:'error', msg:'No audience selected.' });
      if (!preheader) warnings.push({ level:'warn', msg:'No preheader text. Adding a preheader increases open rates by previewing your content.' });
      const html = editor.runCommand('gjs-get-inlined-html') || '';
      if (html.includes('placehold.co')) warnings.push({ level:'warn', msg:'Placeholder images detected — replace them with real images before sending.' });
      if (subject.length > 60) warnings.push({ level:'warn', msg:`Subject is ${subject.length} characters (recommended: under 60 for mobile).` });

      if (warnings.length) {
        const errors = warnings.filter(w => w.level === 'error');
        if (!errors.length) {
          // Only warnings — show modal with option to continue or fix
          const proceed = await new Promise(resolve => {
            const dlg = document.createElement('div'); dlg.className = 'modal';
            dlg.innerHTML = '<div class="modal-card" style="max-width:420px">'
              + '<h3 style="margin:0 0 12px">Pre-send check</h3>'
              + warnings.map(w => `<div style="display:flex;gap:8px;margin-bottom:8px"><span style="font-size:16px">${w.level==='error'?'🔴':'⚠️'}</span><span style="font-family:Arial,sans-serif;font-size:13px;color:#374151">${w.msg}</span></div>`).join('')
              + '<div class="form-actions" style="margin-top:16px">'
              + '<button class="ghost-btn" id="pf-fix">Go back and fix</button>'
              + '<button class="primary-btn" id="pf-go">Send anyway</button>'
              + '</div></div>';
            document.body.appendChild(dlg);
            dlg.querySelector('#pf-fix').onclick = () => { dlg.remove(); resolve(false); };
            dlg.querySelector('#pf-go').onclick = () => { dlg.remove(); resolve(true); };
          });
          if (!proceed) return;
        } else {
          // Hard errors — show modal, must fix
          const dlg = document.createElement('div'); dlg.className = 'modal';
          dlg.innerHTML = `<div class="modal-card" style="max-width:420px">
            <h3 style="margin:0 0 12px">Can’t send yet</h3>
            ${warnings.map(w => `<div style="display:flex;gap:8px;margin-bottom:8px"><span style="font-size:16px">${w.level==='error'?'🔴':'⚠️'}</span><span style="font-family:Arial,sans-serif;font-size:13px;color:#374151">${w.msg}</span></div>`).join('')}
            <div class="form-actions" style="margin-top:16px"><button class="primary-btn" id="pf-ok">OK, I’ll fix it</button></div></div>`;
          document.body.appendChild(dlg);
          dlg.querySelector('#pf-ok').onclick = () => dlg.remove();
          return;
        }
      }

      const btn = el.querySelector('#send-btn'); btn.textContent = 'Saving…'; btn.disabled = true;
      const savedId = await window.api.campaignSave({
        id: c.id,
        account_id: accountId,
        audience_id: audienceId,
        subject,
        subject_b: el.querySelector('#subject-b')?.value || '',
        preheader,
        description: el.querySelector('#description')?.value || '',
        utm_campaign: utmEl.value,
        scheduled_at: el.querySelector('#scheduled-at')?.value ? el.querySelector('#scheduled-at').value.replace('T', ' ') : null,
        trigger_type: el.querySelector('#welcome-trigger')?.checked ? 'welcome' : null,
        rss_url: el.querySelector('#rss-url')?.value.trim() || null,
        ab_send_winner_hours: Number(el.querySelector('#ab-winner-hours')?.value || 0),
        from_name_override: el.querySelector('#from-name-override')?.value.trim() || null,
        from_email_override: el.querySelector('#from-email-override')?.value.trim() || null,
        design_json: JSON.stringify(editor.getProjectData()),
        html,
      });
      const id = c.id || Number(savedId);
      clearTimeout(autoTimer);
      ctx.params = { sendCampaignId: id };
      const { mount: sendMount } = await import('./send.js');
      el.innerHTML = ''; sendMount(el, ctx);
    };
    // Cmd+S to save without navigating away
    document.addEventListener('keydown', function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); el.querySelector('#save')?.click(); }
      if (!el.isConnected) document.removeEventListener('keydown', onKey);
    });
    el.querySelector('#save').onclick = async () => {
      const btn = el.querySelector('#save'); btn.textContent = 'Saving…'; btn.disabled = true;
      await doAutoSave();
      btn.textContent = 'Saved ✓'; btn.disabled = false;
      setTimeout(() => { btn.textContent = 'Save'; }, 2000);
    };
  }
}
