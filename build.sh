#!/bin/sh
# Bundles src/main.js with three.js into one self-contained index.html
set -e
cd "$(dirname "$0")"
NM=C:/Users/lorne/.claude/skills/teardown/node_modules
NODE_PATH=$NM "$NM/.bin/esbuild" src/main.js --bundle --minify --format=iife --outfile=bundle.js --log-level=warning
node -e "const fs=require('fs');const t=fs.readFileSync('template.html','utf8');const b=fs.readFileSync('bundle.js','utf8');fs.writeFileSync('index.html',t.split('/*BUNDLE*/').join(b));fs.unlinkSync('bundle.js');console.log('index.html',fs.statSync('index.html').size,'bytes')"
