/* Executed by Illustrator; LAYOUT_CONFIG is prepended by the PowerShell runner. */
(function (cfg) {
    var mm = 72 / 25.4, output = null, source = null, reopened = null;
    var previous = app.documents.length ? app.activeDocument : null;
    var oldInteraction = app.userInteractionLevel;
    var report = {status: 'running', illustratorVersion: app.version, widthMm: cfg.widthMm,
        heightMm: cfg.heightMm, panels: [], warnings: [], visualQA: 'not-performed'};
    function json(value) {
        if (value === null || typeof value === 'undefined') return 'null';
        if (typeof value === 'string') return '"' + value.replace(/[\\"\u0000-\u001f\u2028\u2029]/g, function(c) {
            return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
        }) + '"';
        if (typeof value === 'number') return isFinite(value) ? String(value) : 'null';
        if (typeof value === 'boolean') return String(value);
        var parts = [], k;
        if (value instanceof Array) {
            for (k = 0; k < value.length; k++) parts.push(json(value[k]));
            return '[' + parts.join(',') + ']';
        }
        for (k in value) if (value.hasOwnProperty(k)) parts.push(json(k) + ':' + json(value[k]));
        return '{' + parts.join(',') + '}';
    }
    function writeReport() {
        var f = new File(cfg.outputDir + '/layout-report.json');
        f.encoding = 'UTF-8';
        if (!f.open('w')) throw new Error('Cannot write report: ' + f.error);
        f.write(json(report)); f.close();
    }
    function black() { var c = new RGBColor(); c.red=0; c.green=0; c.blue=0; return c; }
    function audit(container) {
        var fonts = {}, min = null, max = null, texts = container.textFrames;
        var fontNames = [], t, i, j, chars, size;
        for (i=0; i<texts.length; i++) {
            chars = texts[i].characters;
            for (j=0; j<chars.length; j++) {
                t = chars[j].characterAttributes;
                try { fonts[t.textFont.name] = true; } catch (ignore) {}
                size = t.size;
                if (typeof size === 'number' && size > 0) { min = min === null ? size : Math.min(min,size); max = max === null ? size : Math.max(max,size); }
            }
        }
        for (t in fonts) if (fonts.hasOwnProperty(t)) fontNames.push(t);
        return {textFrames: texts.length, fonts: fontNames, minFontPt:min, maxFontPt:max,
            rasterItems:container.rasterItems.length, linkedItems:container.placedItems.length};
    }
    function normalizeLabel(s) { return s.replace(/^\s+|\s+$/g,''); }
    function unlockLayers(layers) {
        for (var i=0;i<layers.length;i++) { layers[i].locked=false; unlockLayers(layers[i].layers); }
    }
    try {
        app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
        var labelFont;
        try { labelFont = app.textFonts.getByName('Arial-BoldMT'); }
        catch (missingArial) {
            try { labelFont = app.textFonts.getByName('Helvetica-Bold'); report.warnings.push('Arial Bold unavailable; Helvetica Bold used for new labels.'); }
            catch (missingHelvetica) { throw new Error('Neither Arial Bold nor Helvetica Bold is installed'); }
        }
        output = app.documents.add(DocumentColorSpace.RGB, cfg.widthMm*mm, cfg.heightMm*mm);
        output.artboards[0].artboardRect = [0,cfg.heightMm*mm,cfg.widthMm*mm,0];
        var bgLayer=output.layers[0]; bgLayer.name='Background';
        var bg=bgLayer.pathItems.rectangle(cfg.heightMm*mm,0,cfg.widthMm*mm,cfg.heightMm*mm);
        var white=new RGBColor(); white.red=255; white.green=255; white.blue=255;
        bg.fillColor=white; bg.stroked=false; bgLayer.locked=true;
        for (var p=0;p<cfg.panels.length;p++) {
            var panel=cfg.panels[p], itemReport={label:panel.label,file:panel.file,bounds:panel.bounds};
            report.panels.push(itemReport);
            report.stage='import-panel-'+panel.label; writeReport();
            var sourceFile=new File(panel.file);
            for (var existing=0;existing<app.documents.length;existing++) {
                var existingPath='';
                try { existingPath=app.documents[existing].fullName.fsName.toLowerCase(); } catch (unsavedDocument) {}
                if (existingPath === sourceFile.fsName.toLowerCase()) throw new Error('Source SVG is already open; close it or use a separate saved copy: '+panel.file);
            }
            source=app.open(sourceFile);
            itemReport.imported=audit(source);
            var oldLabels=[], oldFrames=[], i;
            for (i=0;i<source.textFrames.length;i++) {
                var content=normalizeLabel(source.textFrames[i].contents);
                if (/^[a-z]$/.test(content)) { oldLabels.push(content); oldFrames.push(source.textFrames[i]); }
            }
            itemReport.possibleExistingLabels=oldLabels;
            if (oldLabels.length && panel.existingLabels === 'reject') throw new Error('Panel '+panel.label+' contains possible existing labels ('+oldLabels.join(',')+'); inspect before choosing remove-exact or keep.');
            if (panel.existingLabels === 'keep' && (oldLabels.length !== 1 || oldLabels[0] !== panel.label)) report.warnings.push('Panel '+panel.label+': keep policy requires visual verification of existing/outlined label.');
            unlockLayers(source.layers);
            if (panel.existingLabels === 'remove-exact') {
                for (i=oldFrames.length-1;i>=0;i--) { oldFrames[i].locked=false; oldFrames[i].remove(); }
                itemReport.removedLabels=oldLabels;
            }
            var rect=source.artboards[source.artboards.getActiveArtboardIndex()].artboardRect;
            var bounds=panel.bounds === 'visible' ? source.visibleBounds : rect;
            var sw=bounds[2]-bounds[0], sh=bounds[1]-bounds[3];
            if (!(sw>0 && sh>0)) throw new Error('Empty source bounds: '+panel.file);
            var copyItems=[];
            for (i=source.pageItems.length-1;i>=0;i--) {
                var pageItem=source.pageItems[i];
                if (pageItem.parent.typename === 'Layer') {
                    var parent=pageItem.parent, visible=!pageItem.hidden;
                    while (parent && parent.typename === 'Layer') { if (!parent.visible) visible=false; parent=parent.parent; }
                    if (visible) copyItems.push({item:pageItem,bounds:pageItem.geometricBounds});
                }
            }
            if (!copyItems.length) throw new Error('Source contains no visible top-level artwork: '+panel.file);
            output.activate();
            var layer=output.layers.add(); layer.name='Panel_'+panel.label;
            var group=layer.groupItems.add(); group.name='Panel_'+panel.label+'_artwork';
            for (i=0;i<copyItems.length;i++) {
                // Cross-document copies use different document origins and cannot
                // target a GroupItem directly in Illustrator 30. Restore coordinates
                // before creating the SVG viewport clipping rectangle.
                var duplicate=copyItems[i].item.duplicate(layer,ElementPlacement.PLACEATBEGINNING);
                duplicate.move(group,ElementPlacement.PLACEATBEGINNING);
                var duplicatedBounds=duplicate.geometricBounds, originalBounds=copyItems[i].bounds;
                duplicate.translate(originalBounds[0]-duplicatedBounds[0],originalBounds[1]-duplicatedBounds[1]);
            }
            source.close(SaveOptions.DONOTSAVECHANGES); source=null;
            // A clip rectangle preserves the original SVG viewport. In visible mode it
            // also creates a stable positioning frame; nested clipping still needs QA.
            var clip=group.pathItems.rectangle(bounds[1],bounds[0],sw,sh);
            clip.filled=false; clip.stroked=false; clip.clipping=true;
            clip.zOrder(ZOrderMethod.BRINGTOFRONT); group.clipped=true;
            var labelStrip=4*mm;
            var scale=Math.min(panel.widthMm*mm/sw,(panel.heightMm*mm-labelStrip)/sh);
            itemReport.scale=scale;
            group.resize(scale*100,scale*100,true,true,true,true,scale*100,Transformation.TOPLEFT);
            // Use the clipping path itself, not group bounds (which may include
            // off-viewport artwork), to calculate the final translation.
            var frame=clip.geometricBounds;
            var left=panel.xMm*mm+(panel.widthMm*mm-sw*scale)/2;
            var top=(cfg.heightMm-panel.yMm)*mm-labelStrip-((panel.heightMm*mm-labelStrip)-sh*scale)/2;
            group.translate(left-frame[0],top-frame[1]);
            itemReport.documentAfterPanel=audit(output);
            // Audit only this panel by comparing its imported font sizes and scale;
            // output audit above captures fonts/objects but includes earlier panels.
            itemReport.expectedMinFontPt=itemReport.imported.minFontPt === null ? null : itemReport.imported.minFontPt*scale;
            if (itemReport.expectedMinFontPt !== null && itemReport.expectedMinFontPt<5) report.warnings.push('Panel '+panel.label+': source text scales below 5 pt; revise layout or typography.');
            if (itemReport.imported.maxFontPt !== null && itemReport.imported.maxFontPt*scale>7) report.warnings.push('Panel '+panel.label+': some source text scales above 7 pt; inspect typography and existing labels.');
            if (itemReport.imported.textFrames===0) report.warnings.push('Panel '+panel.label+': no editable text detected; inspect for outlined text.');
            if (itemReport.imported.rasterItems || itemReport.imported.linkedItems) report.warnings.push('Panel '+panel.label+': inspect raster effective resolution and external links separately.');
            if (panel.existingLabels !== 'keep') {
                var text=layer.textFrames.add(); text.name='Label_'+panel.label; text.contents=panel.label;
                text.textRange.characterAttributes.textFont=labelFont;
                text.textRange.characterAttributes.size=8;
                text.textRange.characterAttributes.fillColor=black();
                text.position=[panel.xMm*mm,(cfg.heightMm-panel.yMm)*mm-8];
            }
        }
        output.activate();
        report.finalDocument=audit(output);
        var stem=cfg.outputDir+'/'+cfg.name;
        var ai=new IllustratorSaveOptions(); ai.pdfCompatible=true; ai.compressed=true; ai.embedLinkedFiles=true;
        report.stage='save-ai'; writeReport();
        output.saveAs(new File(stem+'.ai'),ai);
        var pdf=new PDFSaveOptions(); pdf.preserveEditability=true; pdf.fontSubsetThreshold=100;
        report.stage='save-pdf'; writeReport();
        output.saveAs(new File(stem+'.pdf'),pdf);
        var svg=new ExportOptionsSVG(); svg.embedRasterImages=true; svg.preserveEditability=true;
        svg.fontType=SVGFontType.SVGFONT; svg.coordinatePrecision=5;
        svg.fontSubsetting=SVGFontSubsetting.GLYPHSUSED;
        report.stage='export-svg'; writeReport();
        output.exportFile(new File(stem+'.svg'),ExportType.SVG,svg);
        var png=new ExportOptionsPNG24(); png.artBoardClipping=true; png.transparency=false;
        png.antiAliasing=true; png.horizontalScale=cfg.previewPpi/72*100; png.verticalScale=cfg.previewPpi/72*100;
        report.stage='export-preview'; writeReport();
        output.exportFile(new File(stem+'_preview.png'),ExportType.PNG24,png);
        output.close(SaveOptions.DONOTSAVECHANGES); output=null;
        reopened=app.open(new File(stem+'.ai'));
        var panelLayers=0;
        for (var l=0;l<reopened.layers.length;l++) if (/^Panel_/.test(reopened.layers[l].name)) panelLayers++;
        var savedRect=reopened.artboards[0].artboardRect;
        if (panelLayers !== cfg.panels.length || Math.abs((savedRect[2]-savedRect[0])/mm-cfg.widthMm)>0.01 || Math.abs((savedRect[1]-savedRect[3])/mm-cfg.heightMm)>0.01) throw new Error('Reopened AI does not match the requested panel count or canvas size');
        report.reopenAI={passed:true,panelLayers:panelLayers,artboards:reopened.artboards.length};
        reopened.close(SaveOptions.DONOTSAVECHANGES); reopened=null;
        report.stage='finished'; report.status='exported-awaiting-visual-qa';
        writeReport();
        return 'exported-awaiting-visual-qa';
    } catch (error) {
        report.status='failed'; report.error=String(error); report.errorLine=error.line || null;
        try { writeReport(); } catch (reportError) {}
        throw error;
    } finally {
        if (source) try { source.close(SaveOptions.DONOTSAVECHANGES); } catch (e1) {}
        if (output) try { output.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {}
        if (reopened) try { reopened.close(SaveOptions.DONOTSAVECHANGES); } catch (e3) {}
        app.userInteractionLevel=oldInteraction;
        if (previous) try { previous.activate(); } catch (e4) {}
    }
})(LAYOUT_CONFIG);
