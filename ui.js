/* Shared look and behaviour helpers for index.html, buyers.html and onboard.html.
   1. One icon family: the emoji used as icons in the page text are drawn as line icons.
   2. Keyboard: the bottom bar moves away while typing and the field in use stays visible.
   3. Announcements: toasts are read out, and the page says when the internet is off.
   No data is read or changed here.
   Icon shapes: Lucide (https://lucide.dev), ISC License, Copyright (c) 2026 Lucide Icons and Contributors. */
(function () {
'use strict';
const SHAPES = {
  "arrow-down-left": "<path d='M17 7 7 17'/><path d='M17 17H7V7'/>",
  "arrow-left": "<path d='m12 19-7-7 7-7'/><path d='M19 12H5'/>",
  "arrow-left-right": "<path d='M8 3 4 7l4 4'/><path d='M4 7h16'/><path d='m16 21 4-4-4-4'/><path d='M20 17H4'/>",
  "arrow-up-right": "<path d='M7 7h10v10'/><path d='M7 17 17 7'/>",
  "ban": "<circle cx='12' cy='12' r='10'/><path d='M4.929 4.929 19.07 19.071'/>",
  "bell": "<path d='M10.268 21a2 2 0 0 0 3.464 0'/><path d='M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326'/>",
  "building-2": "<path d='M10 12h4'/><path d='M10 8h4'/><path d='M14 21v-3a2 2 0 0 0-4 0v3'/><path d='M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2'/><path d='M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16'/>",
  "calendar": "<path d='M8 2v3'/><path d='M16 2v3'/><rect x='3' y='3' width='18' height='18' rx='2'/><path d='M3 9h18'/>",
  "calendar-clock": "<path d='M16 2v3'/><path d='M17 15.5v1.7l1 .625'/><path d='M21 8.936V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.935'/><path d='M3 9h9.873'/><path d='M8 2v3'/><circle cx='17' cy='17' r='5'/>",
  "calendar-days": "<path d='M8 2v3'/><path d='M16 2v3'/><rect x='3' y='3' width='18' height='18' rx='2'/><path d='M3 9h18'/><path d='M8 13h.01'/><path d='M12 13h.01'/><path d='M16 13h.01'/><path d='M8 17h.01'/><path d='M12 17h.01'/><path d='M16 17h.01'/>",
  "camera": "<path d='M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z'/><circle cx='12' cy='13' r='3'/>",
  "car": "<path d='M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2'/><circle cx='7' cy='17' r='2'/><path d='M9 17h6'/><circle cx='17' cy='17' r='2'/>",
  "chart-column": "<path d='M3 3v16a2 2 0 0 0 2 2h16'/><path d='M18 17V9'/><path d='M13 17V5'/><path d='M8 17v-3'/>",
  "check": "<path d='M20 6 9 17l-5-5'/>",
  "chevron-left": "<path d='m15 18-6-6 6-6'/>",
  "chevron-right": "<path d='m9 18 6-6-6-6'/>",
  "circle-alert": "<circle cx='12' cy='12' r='10'/><line x1='12' x2='12' y1='8' y2='12'/><line x1='12' x2='12.01' y1='16' y2='16'/>",
  "circle-check": "<circle cx='12' cy='12' r='10'/><path d='m16 9-5.5 5.5L8 12'/>",
  "circle-pause": "<circle cx='12' cy='12' r='10'/><line x1='10' x2='10' y1='15' y2='9'/><line x1='14' x2='14' y1='15' y2='9'/>",
  "circle-plus": "<circle cx='12' cy='12' r='10'/><path d='M8 12h8'/><path d='M12 8v8'/>",
  "circle-question-mark": "<circle cx='12' cy='12' r='10'/><path d='M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5'/><path d='M12 17h.01'/>",
  "circle-stop": "<circle cx='12' cy='12' r='10'/><rect x='9' y='9' width='6' height='6' rx='1'/>",
  "circle-x": "<circle cx='12' cy='12' r='10'/><path d='m15 9-6 6'/><path d='m9 9 6 6'/>",
  "clipboard-list": "<rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/>",
  "clock": "<circle cx='12' cy='12' r='10'/><path d='M12 6v6l4 2'/>",
  "compass": "<circle cx='12' cy='12' r='10'/><path d='m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z'/>",
  "credit-card": "<rect width='20' height='14' x='2' y='5' rx='2'/><line x1='2' x2='22' y1='10' y2='10'/><path d='M6 14h2'/>",
  "download": "<path d='M12 15V3'/><path d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'/><path d='m7 10 5 5 5-5'/>",
  "flame": "<path d='M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4'/>",
  "folder": "<path d='M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'/>",
  "footprints": "<path d='M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0'/><path d='M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0'/><path d='M16 17h4'/><path d='M4 13h4'/>",
  "handshake": "<path d='m11 17 2 2a1 1 0 1 0 3-3'/><path d='m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4'/><path d='m21 3 1 11h-2'/><path d='M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3'/><path d='M3 4h8'/>",
  "heart-handshake": "<path d='M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762'/>",
  "history": "<path d='M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8'/><path d='M3 3v5h5'/><path d='M12 7v5l4 2'/>",
  "hourglass": "<path d='M5 22h14'/><path d='M5 2h14'/><path d='M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22'/><path d='M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2'/>",
  "house": "<path d='M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8'/><path d='M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/>",
  "image": "<rect width='18' height='18' x='3' y='3' rx='2' ry='2'/><circle cx='9' cy='9' r='2'/><path d='m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21'/>",
  "inbox": "<polyline points='22 12 16 12 14 15 10 15 8 12 2 12'/><path d='M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11'/>",
  "info": "<circle cx='12' cy='12' r='10'/><path d='M12 16v-4'/><path d='M12 8h.01'/>",
  "key-round": "<path d='M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z'/><circle cx='16.5' cy='7.5' r='.5' fill='currentColor'/>",
  "layers": "<path d='M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z'/><path d='M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12'/><path d='M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17'/>",
  "link": "<path d='m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13'/><path d='m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11'/><path d='m9 15 6-6'/>",
  "lock": "<rect width='18' height='11' x='3' y='11' rx='2' ry='2'/><path d='M7 11V7a5 5 0 0 1 10 0v4'/>",
  "log-out": "<path d='m16 17 5-5-5-5'/><path d='M21 12H9'/><path d='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4'/>",
  "mail": "<path d='m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7'/><rect x='2' y='4' width='20' height='16' rx='2'/>",
  "map-pin": "<path d='M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0'/><circle cx='12' cy='10' r='3'/>",
  "map-pinned": "<path d='M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0'/><path d='M4.474 15h-.197a1 1 0 0 0-.969.753l-1.097 4.35a1.5 1.5 0 0 0 1.444 1.898L20.344 22a1.5 1.5 0 0 0 1.446-1.897l-1.098-4.35a1 1 0 0 0-.969-.753h-.197'/><circle cx='12' cy='8' r='2'/>",
  "megaphone": "<path d='M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z'/><path d='M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14'/><path d='M8 6v8'/>",
  "menu": "<path d='M4 5h16'/><path d='M4 12h16'/><path d='M4 19h16'/>",
  "message-circle": "<path d='M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719'/>",
  "monitor": "<rect width='20' height='14' x='2' y='3' rx='2'/><line x1='8' x2='16' y1='21' y2='21'/><line x1='12' x2='12' y1='17' y2='21'/>",
  "party-popper": "<path d='M10 2.015a3 3 0 0 1 .836 3.216'/><path d='M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2'/><path d='M15 2h.01'/><path d='M21 16h.01'/><path d='M22 11.764a3 3 0 0 0-4.246.247'/><path d='M22 7h.01'/><path d='M3.828 15.828 8.13 20.13'/><path d='m5.46 11.462 7.001 7'/><path d='M6 3h.01'/><path d='M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z'/>",
  "pencil": "<path d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'/><path d='m15 5 4 4'/>",
  "phone": "<path d='M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384'/>",
  "phone-incoming": "<path d='M16 2v6h6'/><path d='m22 2-6 6'/><path d='M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384'/>",
  "pin": "<path d='M12 17v5'/><path d='M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z'/>",
  "plus": "<path d='M5 12h14'/><path d='M12 5v14'/>",
  "receipt": "<path d='M12 17V7'/><path d='M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8'/><path d='M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z'/>",
  "refresh-cw": "<path d='M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8'/><path d='M21 3v5h-5'/><path d='M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16'/><path d='M8 16H3v5'/>",
  "repeat": "<path d='m17 2 4 4-4 4'/><path d='M3 11v-1a4 4 0 0 1 4-4h14'/><path d='m7 22-4-4 4-4'/><path d='M21 13v1a4 4 0 0 1-4 4H3'/>",
  "ruler": "<path d='M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z'/><path d='m14.5 12.5 2-2'/><path d='m11.5 9.5 2-2'/><path d='m8.5 6.5 2-2'/><path d='m17.5 15.5 2-2'/>",
  "save": "<path d='M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'/><path d='M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7'/><path d='M7 3v4a1 1 0 0 0 1 1h7'/>",
  "scale": "<path d='M12 3v18'/><path d='m19 8 3 8a5 5 0 0 1-6 0zV7'/><path d='M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1'/><path d='m5 8 3 8a5 5 0 0 1-6 0zV7'/><path d='M7 21h10'/>",
  "search": "<path d='m21 21-4.34-4.34'/><circle cx='11' cy='11' r='8'/>",
  "settings": "<path d='M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915'/><circle cx='12' cy='12' r='3'/>",
  "share-2": "<circle cx='18' cy='5' r='3'/><circle cx='6' cy='12' r='3'/><circle cx='18' cy='19' r='3'/><line x1='8.59' x2='15.42' y1='13.51' y2='17.49'/><line x1='15.41' x2='8.59' y1='6.51' y2='10.49'/>",
  "skip-forward": "<path d='M21 4v16'/><path d='M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z'/>",
  "smartphone": "<rect x='6' y='2' width='12' height='20' rx='2' ry='2'/><path d='M12 18h.01'/>",
  "sofa": "<path d='M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3'/><path d='M2 16a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z'/><path d='M4 18v2'/><path d='M20 18v2'/><path d='M12 4v9'/>",
  "sparkles": "<path d='M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z'/><path d='M20 2v4'/><path d='M22 4h-4'/><circle cx='4' cy='20' r='2'/>",
  "square-check": "<rect width='18' height='18' x='3' y='3' rx='2'/><path d='m16 9-5.5 5.5L8 12'/>",
  "star": "<path d='M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z'/>",
  "sticky-note": "<path d='M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z'/><path d='M15 3v5a1 1 0 0 0 1 1h5'/>",
  "store": "<path d='M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5'/><path d='M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244'/><path d='M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05'/>",
  "tag": "<path d='M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z'/><circle cx='7.5' cy='7.5' r='.5' fill='currentColor'/>",
  "target": "<circle cx='12' cy='12' r='10'/><circle cx='12' cy='12' r='6'/><circle cx='12' cy='12' r='2'/>",
  "trash-2": "<path d='M10 11v6'/><path d='M14 11v6'/><path d='M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6'/><path d='M3 6h18'/><path d='M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'/>",
  "trending-up": "<path d='M16 7h6v6'/><path d='m22 7-8.5 8.5-5-5L2 17'/>",
  "triangle-alert": "<path d='m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3'/><path d='M12 9v4'/><path d='M12 17h.01'/>",
  "trophy": "<path d='M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2'/><path d='M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2'/><path d='M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3'/><path d='M4 22h16'/><path d='M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z'/><path d='M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3'/>",
  "undo-2": "<path d='M9 14 4 9l5-5'/><path d='M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11'/>",
  "upload": "<path d='M12 3v12'/><path d='m17 8-5-5-5 5'/><path d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'/>",
  "user": "<path d='M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2'/><circle cx='12' cy='7' r='4'/>",
  "users": "<path d='M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'/><path d='M16 3.128a4 4 0 0 1 0 7.744'/><path d='M22 21v-2a4 4 0 0 0-3-3.87'/><circle cx='9' cy='7' r='4'/>",
  "video": "<path d='m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5'/><rect x='2' y='6' width='14' height='12' rx='2'/>",
  "wallet": "<path d='M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1'/><path d='M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'/>",
  "wrench": "<path d='M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z'/>",
  "x": "<path d='M18 6 6 18'/><path d='m6 6 12 12'/>",
  "zap": "<path d='M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z'/>"
};
const GLYPHS = {
  '🏠': 'house', '🏡': 'house', '📞': 'phone', '🗂': 'folder', '👥': 'users', '🧑‍🤝‍🧑': 'users',
  '📈': 'trending-up', '📊': 'chart-column', '🔁': 'repeat', '⟳': 'refresh-cw', '↻': 'refresh-cw', '📅': 'calendar',
  '🗓': 'calendar-days', '📆': 'calendar-days', '🔔': 'bell', '🏢': 'building-2', '🏬': 'store', '🔎': 'search',
  '🔍': 'search', '💬': 'message-circle', '💾': 'save', '⭐': 'star', '🤝': 'handshake', '📋': 'clipboard-list',
  '👤': 'user', '🧑': 'user', '⏳': 'hourglass', '⏰': 'clock', '🏷': 'tag', '📲': 'phone-incoming',
  '🎯': 'target', '⬇️': 'download', '⬇': 'download', '📥': 'download', '⬆️': 'upload', '📤': 'share-2',
  '📱': 'smartphone', '✏️': 'pencil', '📝': 'sticky-note', '📜': 'history', '➕': 'plus', '💰': 'wallet',
  '💳': 'credit-card', '🧾': 'receipt', '🆕': 'circle-plus', '🔜': 'calendar-clock', '⏩': 'calendar-clock', '➡️': 'calendar-clock',
  '✨': 'sparkles', '📍': 'map-pin', '📌': 'pin', '🗺': 'map-pinned', '🚫': 'ban', '⛔': 'circle-x',
  '❌': 'circle-x', '✅': 'circle-check', '☑️': 'square-check', '✔': 'check', '✓': 'check', '⚠️': 'triangle-alert',
  '❗': 'circle-alert', '❓': 'circle-question-mark', '🤔': 'circle-question-mark', '←': 'arrow-left', '↩': 'undo-2', '↗️': 'arrow-up-right',
  '↙️': 'arrow-down-left', '⇄': 'arrow-left-right', '📭': 'inbox', '⚙️': 'settings', '🎉': 'party-popper', '🔗': 'link',
  '🚶': 'footprints', '🎥': 'video', '✉️': 'mail', '📨': 'mail', '📩': 'mail', '⚖️': 'scale',
  '⏭': 'skip-forward', '📐': 'ruler', '🛋': 'sofa', '🧭': 'compass', '☰': 'menu', '⎋': 'log-out',
  '🗑': 'trash-2', '⏹': 'circle-stop', '⏸': 'circle-pause', '🏆': 'trophy', '💻': 'monitor', '⚡': 'zap',
  '🔑': 'key-round', '🔒': 'lock', '🖼': 'image', '📷': 'camera', '📢': 'megaphone', '🛠': 'wrench',
  '🔥': 'flame', '✕': 'x', '✗': 'x', '✖': 'x', '▤': 'layers', '📵': 'ban',
  '🙏': 'heart-handshake', 'ℹ️': 'info', '🚗': 'car', '◀': 'chevron-left', '▶': 'chevron-right', '‹': 'chevron-left',
  '›': 'chevron-right'
};
const TONES = {'⛔': 'bad', '❌': 'bad', '✅': 'good', '⚠️': 'warn', '❗': 'bad', '🎉': 'good'};
// Spoken name for buttons that show only an icon.
const NAMES = {'✕': 'Close', '✖': 'Close', '✗': 'Close', '◀': 'Previous', '‹': 'Previous', '▶': 'Next', '›': 'Next', '✔': 'Mark as done', '📞': 'Call', '⟳': 'Refresh', '🗑': 'Delete', '✏️': 'Edit'};
// Text people read, copy or type is never touched: message boxes, message previews and form values.
const SKIP = 'textarea,input,select,script,style,pre,svg,[data-raw],[style*="pre-wrap"]';
const bare = s => s.replace(/\uFE0F/g, '');
const LOOK = {}, TONE = {}, NAME = {};
for (const k in GLYPHS) LOOK[bare(k)] = GLYPHS[k];
for (const k in TONES) TONE[bare(k)] = TONES[k];
for (const k in NAMES) NAME[bare(k)] = NAMES[k];
const RX = new RegExp('(' + Object.keys(LOOK).sort((a, b) => b.length - a.length).join('|') + ')\uFE0F?', 'g');
const NS = 'http://www.w3.org/2000/svg';

function icon(g) {
  const k = bare(g), s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  s.setAttribute('class', 'i' + (TONE[k] ? ' i-' + TONE[k] : '')); s.setAttribute('aria-hidden', 'true');
  s.setAttribute('width', '1.15em'); s.setAttribute('height', '1.15em'); // right size even if ui.css did not load
  u.setAttribute('href', '#i-' + LOOK[k]); s.appendChild(u); return s;
}
function swap(n) {
  const t = n.nodeValue; RX.lastIndex = 0;
  if (!t || !RX.test(t)) return;
  const p = n.parentElement; if (!p) return;
  if (p.tagName === 'OPTION') { // an option can hold text only; its value must be written out, else the value would change too
    if (p.hasAttribute('value')) { const c = t.replace(RX, '').trim(); if (c !== t) n.nodeValue = c; }
    return;
  }
  if (p.closest(SKIP)) return;
  const note = p.closest('.note'), f = document.createDocumentFragment(); let at = 0, m; // in a saved note only the leading mark is ours
  RX.lastIndex = 0;
  while ((m = RX.exec(t))) {
    if (note && m.index) break;
    if (m.index > at) f.appendChild(document.createTextNode(t.slice(at, m.index)));
    f.appendChild(icon(m[0])); at = m.index + m[0].length;
  }
  if (!at) return;
  if (at < t.length) f.appendChild(document.createTextNode(t.slice(at)));
  const b = p.closest('button,a');
  if (b && !b.getAttribute('aria-label') && !b.title) { const only = bare(b.textContent.trim()); if (NAME[only]) b.setAttribute('aria-label', NAME[only]); }
  n.replaceWith(f);
}
function draw(root) {
  if (root.nodeType === 3) return swap(root);
  if (root.nodeType !== 1 || root.namespaceURI === NS) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), l = [];
  while (w.nextNode()) l.push(w.currentNode);
  l.forEach(swap);
}

const sprite = document.createElementNS(NS, 'svg');
sprite.setAttribute('style', 'display:none'); sprite.setAttribute('aria-hidden', 'true');
sprite.innerHTML = Object.keys(SHAPES).map(k => '<symbol id="i-' + k + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + SHAPES[k] + '</symbol>').join('');
document.body.prepend(sprite);
draw(document.body);
// Runs before the browser paints, so the emoji never flash on screen.
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.isConnected) draw(n); })
  .observe(document.body, {childList: true, subtree: true});

/* ---- keyboard ---- */
const typing = e => !!e && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|date|time|datetime-local|range|color)$/.test(e.type)));
const vv = window.visualViewport; let tall = innerHeight, wide = innerWidth;
function fit() {
  const h = vv ? vv.height * vv.scale : innerHeight;
  if (innerWidth !== wide) { wide = innerWidth; tall = h; } // phone turned
  tall = Math.max(tall, h);
  const open = typing(document.activeElement) && tall - h > 140, was = document.body.classList.contains('kb');
  document.body.classList.toggle('kb', open);
  // iPhone: the page keeps its height and the keyboard lies over it. Android shrinks the page, so this is 0 there.
  document.documentElement.style.setProperty('--kb', open ? Math.max(0, Math.round(innerHeight - h)) + 'px' : '0px');
  if (open && !was) show();
}
function show() {
  const e = document.activeElement; if (!typing(e)) return;
  const r = e.getBoundingClientRect(), end = vv ? vv.offsetTop + vv.height : innerHeight;
  if (r.top < 64 || r.bottom > end - 76) e.scrollIntoView({block: 'center'});
}
(vv || window).addEventListener('resize', fit);
document.addEventListener('focusin', () => setTimeout(fit, 60));
document.addEventListener('focusout', () => setTimeout(fit, 60));

/* ---- announcements ---- */
const toast = document.getElementById('toast');
if (toast) { toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite'); }
const net = document.createElement('div'); net.id = 'net'; net.setAttribute('role', 'status');
document.body.appendChild(net);
const line = () => { net.textContent = navigator.onLine ? '' : 'No internet. New changes will not be saved.'; };
addEventListener('online', line); addEventListener('offline', line); line();
})();
