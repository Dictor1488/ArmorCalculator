(function () {
  'use strict';

  var WIDTH = 220;
  var MIN_HEIGHT = 24;
  var root = document.getElementById('armor-root');
  var holder = document.getElementById('armor-holder');
  var hud = document.getElementById('armor-hud');
  var lastPayload = null;
  var lastData = null;
  var lastSize = null;
  var logicalHeight = MIN_HEIGHT;
  var textRows = [];
  var activeRows = 0;
  var pollTimer = null;

  function num(value, fallback) {
    value = Number(value);
    return isNaN(value) ? fallback : value;
  }

  function gameUiScale() {
    try {
      if (window.viewEnv && typeof viewEnv.getScale === 'function') {
        var value = num(viewEnv.getScale(), 1);
        if (value > 0) return value;
      }
    } catch (e) {}
    return 1;
  }

  function callModelCommand(name, payload) {
    try {
      if (window.model && typeof window.model[name] === 'function') {
        window.model[name](payload || {});
      }
    } catch (e) {}
  }

  function applyLogicalSize(height) {
    logicalHeight = Math.max(MIN_HEIGHT, Math.ceil(height || MIN_HEIGHT));
    try {
      document.documentElement.style.width = WIDTH + 'px';
      document.documentElement.style.height = logicalHeight + 'px';
      document.body.style.width = WIDTH + 'px';
      document.body.style.height = logicalHeight + 'px';
    } catch (e) {}
    if (root) {
      root.style.width = WIDTH + 'px';
      root.style.height = logicalHeight + 'px';
    }
    if (holder) {
      holder.style.width = WIDTH + 'px';
      holder.style.height = logicalHeight + 'px';
    }
    if (hud) {
      hud.style.width = WIDTH + 'px';
      hud.style.height = logicalHeight + 'px';
    }
  }

  function resizeWindow(height) {
    if (lastSize === null || height !== logicalHeight) applyLogicalSize(height);
    var scale = gameUiScale();
    var width = Math.ceil(WIDTH * scale);
    var physicalHeight = Math.ceil(logicalHeight * scale);
    var key = width + 'x' + physicalHeight + '@' + scale.toFixed(4);
    if (key === lastSize) return;
    lastSize = key;
    try {
      if (window.viewEnv && typeof viewEnv.resizeViewPx === 'function') {
        viewEnv.resizeViewPx(width, physicalHeight);
      }
    } catch (e) {}
    callModelCommand('onResized', { width: width, height: physicalHeight, gameScale: scale });
  }

  function trimRows(count) {
    while (activeRows > count) {
      activeRows--;
      hud.removeChild(textRows[activeRows].node);
    }
  }

  function enabledRows(data) {
    var rows = [];
    if (!data) return rows;
    if (data.armorEnabled === true) {
      rows.push(String(data.armorText || '').replace(/(\d)\s*\/\s*(\d)/g, '$1 / $2'));
    }
    if (data.chanceEnabled === true) rows.push(String(data.chanceText || ''));
    if (data.angleEnabled === true) rows.push(String(data.angleText || ''));
    if (data.effPenEnabled === true) rows.push(String(data.effPenText || ''));
    if (data.killEnabled === true) rows.push(String(data.killText || ''));
    if (data.gunEnabled === true) rows.push(String(data.gunText || ''));
    return rows;
  }

  function createRow(index) {
    var text = document.createElement('div');
    text.className = 'armor-row';
    var backdrop = null;
    if (index === 0) {
      backdrop = document.createElement('div');
      backdrop.style.position = 'absolute';
      backdrop.style.top = '1px';
      backdrop.style.bottom = '1px';
      backdrop.style.backgroundColor = 'rgba(0, 0, 0, 0.58)';
      backdrop.style.borderRadius = '3px';
      backdrop.style.display = 'none';
      text.appendChild(backdrop);
    }
    var outline = document.createElement('div');
    var face = document.createElement('div');
    outline.className = 'armor-outline';
    face.className = 'armor-value';
    text.appendChild(outline);
    text.appendChild(face);
    return { node: text, backdrop: backdrop, armor: false, outline: outline, face: face, value: null, color: null, fontSize: null };
  }

  function updateRow(index, value, y, fontSize, color, armor) {
    var row = textRows[index];
    if (!row) {
      row = createRow(index);
      textRows.push(row);
    }
    // Each slot has a fixed line index, so only font size changes its position.
    if (row.fontSize !== fontSize) {
      row.node.style.fontSize = fontSize + 'px';
      row.node.style.lineHeight = (fontSize + 4) + 'px';
      row.node.style.top = y + 'px';
      row.fontSize = fontSize;
    }
    if (row.color !== color) {
      row.face.style.color = color;
      row.color = color;
    }
    if (row.armor !== armor || (armor && row.value !== value)) {
      row.armor = armor;
      row.backdrop.style.display = armor && value ? 'block' : 'none';
      if (armor && value) {
        // Allow for the compressed digits and side padding without measuring layout.
        var width = Math.min(9, 0.8 + value.replace(/\s/g, '').length * 0.45 +
          (value.match(/\s/g) || []).length * 0.22);
        row.backdrop.style.width = width + 'em';
        row.backdrop.style.left = '50%';
        row.backdrop.style.marginLeft = (-width / 2) + 'em';
      }
    }
    if (row.value !== value) {
      row.outline.textContent = value;
      row.face.textContent = value;
      row.value = value;
    }
    if (index === activeRows) {
      hud.appendChild(row.node);
      activeRows++;
    }
  }

  function draw(data) {
    if (!root || !hud) return;

    var rows = enabledRows(data);
    if (!data || data.visible !== true || rows.length === 0) {
      if (root.className !== 'hidden') root.className = 'hidden';
      resizeWindow(MIN_HEIGHT);
      return;
    }

    var fontSize = Math.max(10, num(data.fontSize, 18));
    var rowHeight = Math.ceil(fontSize + 4);
    var height = Math.max(MIN_HEIGHT, 4 + rows.length * rowHeight);
    resizeWindow(height);
    if (root.className === 'hidden') root.className = '';
    trimRows(rows.length);

    var color = data.color || '#ffffff';
    for (var i = 0; i < rows.length; i++) {
      updateRow(i, rows[i], 2 + i * rowHeight, fontSize, color, i === 0 && data.armorEnabled === true);
    }
  }

  function readPayload() {
    var raw = '';
    try {
      raw = window.model && window.model.payload ? String(window.model.payload) : '';
    } catch (e) {
      raw = '';
    }
    if (raw === lastPayload) return false;
    lastPayload = raw;

    var data = {};
    try {
      data = JSON.parse(raw || '{}');
    } catch (e) {
      data = {};
    }
    lastData = data;
    draw(data);
    return true;
  }

  function tick() {
    readPayload();
  }

  function refreshGeometry() {
    lastSize = null;
    if (lastData) draw(lastData);
    else resizeWindow(MIN_HEIGHT);
  }

  function initialize() {
    resizeWindow(MIN_HEIGHT);
    tick();
    callModelCommand('onReady', {});

    window.setTimeout(tick, 100);
    window.setTimeout(tick, 500);

    if (window.viewEnv && viewEnv.addDataChangedCallback) {
      try { viewEnv.addDataChangedCallback('model', 0, true); } catch (e) {}
    }
    if (window.engine) {
      try { window.engine.on('viewEnv.onDataChanged', tick); } catch (e) {}
      try { window.engine.on('self.onScaleUpdated', refreshGeometry); } catch (e) {}
      try { window.engine.on('clientResized', refreshGeometry); } catch (e) {}
    }
    if (!pollTimer) pollTimer = window.setInterval(tick, 1000);
  }

  if (window.engine && window.engine.whenReady) {
    var domReady = window.isDomBuilt ? Promise.resolve() : new Promise(function (resolve) {
      try { window.engine.on('self.onDomBuilt', resolve); }
      catch (e) { resolve(); }
    });
    Promise.all([window.engine.whenReady, domReady]).then(function () {
      requestAnimationFrame(function () {
        requestAnimationFrame(initialize);
      });
    });
  } else {
    initialize();
  }
}());
