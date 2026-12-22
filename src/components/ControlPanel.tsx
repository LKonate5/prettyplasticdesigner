import { useState } from 'react';
import type { Dispatch } from 'react';
import type { Action } from '../core/state/actions';
import type { AppState } from '../core/state/reducer';
import { computeOrder, type Schedule } from '../core/schedule';
import { randomSeed } from '../core/pattern/prng';
import { effectiveShares, setShare } from '../core/pattern/shares';
import { materialIdsFor, MATERIALS } from '../data/palette';
import type { Layout, MaterialId, ProductSpec } from '../core/types';
import type { ExportLead, LeadRequestContext } from '../embed/email';
import { productPhotoStatus } from '../render/textures';
import type { TextureMap } from '../render/textures';
import { STR } from '../strings';
import { DimensionInputs } from './DimensionInputs';
import { ExportMenu } from './ExportMenu';
import { countFormSent } from '../counts';
import { LeadCaptureModal } from './LeadCaptureModal';
import { ModeToggle } from './ModeToggle';
import { PaletteGrid } from './PaletteGrid';
import { PatternControls } from './PatternControls';
import { ProductPicker } from './ProductPicker';
import { QuotePanel } from './QuotePanel';
import { RequestButtons } from './RequestButtons';
import { SchedulePanel } from './SchedulePanel';
import { ShareButton } from './ShareButton';

/**
 * The left control panel — every design control, plus the schedule and export
 * menu. Under 800 px it becomes a slide-in drawer (the `open` flag).
 */
export function ControlPanel({
  open,
  onClose,
  state,
  product,
  layout,
  schedule,
  textures,
  dispatch,
}: {
  open: boolean;
  onClose: () => void;
  state: AppState;
  product: ProductSpec;
  layout: Layout;
  schedule: Schedule;
  textures: TextureMap;
  dispatch: Dispatch<Action>;
}) {
  const design = state.present;
  const order = computeOrder(product, schedule, design.wastePct, design.repeat);
  // Only judged once the manifest loaded, so no note flashes during startup.
  const photoStatus = textures.size > 0 ? productPhotoStatus(textures, product.id) : 'native';
  const scene = {
    product,
    layout,
    cells: design.cells,
    textures,
    options: design.options,
    pattern: design.pattern,
  };

  // Captured once per tab, shared by ExportMenu and RequestButtons, before
  // their first send/download — see LeadCaptureModal. Kept in sessionStorage
  // so a reload or a new design doesn't ask again until the tab is closed.
  const [lead, setLeadState] = useState<ExportLead | null>(loadSessionLead);
  const setLead = (next: ExportLead) => {
    setLeadState(next);
    saveSessionLead(next);
  };
  const [pendingLead, setPendingLead] = useState<{
    label: string;
    request: LeadRequestContext;
    onReady: (lead: ExportLead) => void;
  } | null>(null);

  const requireLead = (
    label: string,
    onReady: (lead: ExportLead) => void,
    request: LeadRequestContext = { mode: 'generic' },
  ) => {
    if (lead && request.mode === 'generic') {
      onReady(lead);
      return;
    }
    setPendingLead({ label, request, onReady });
  };

  const toggleAllowed = (id: MaterialId) => {
    const has = design.pattern.allowedMaterials.includes(id);
    const next = has
      ? design.pattern.allowedMaterials.filter((m) => m !== id)
      : [...design.pattern.allowedMaterials, id];
    if (next.length === 0) return; // keep at least one
    dispatch({ type: 'SET_PATTERN', pattern: { allowedMaterials: next } });
  };

  // The generator walks the allowed materials in palette order; shares are
  // read and written against that same list.
  const allowedInPaletteOrder = MATERIALS.map((m) => m.id).filter((id) =>
    design.pattern.allowedMaterials.includes(id),
  );
  const shares = effectiveShares(design.pattern, allowedInPaletteOrder);

  return (
    <aside className={`panel${open ? ' open' : ''}`}>
      <div className="brand">
        <div>
          <strong>{STR.brand}</strong>
          <span>{STR.appTitle}</span>
        </div>
        <button className="drawer-done" onClick={onClose} aria-label={STR.seeWall}>
          {STR.seeWall} ✕
        </button>
      </div>

      <ProductPicker
        value={design.productId}
        onChange={(productId) => dispatch({ type: 'SET_PRODUCT', productId })}
      />
      {photoStatus === 'none' && <p className="note">{STR.renderedPreviewNote}</p>}
      {photoStatus === 'borrowed' && <p className="note">{STR.borrowedPhotoNote}</p>}

      <DimensionInputs
        product={product}
        rows={design.rows}
        cols={design.cols}
        options={design.options}
        layout={layout}
        repeat={design.repeat}
        onGrid={(next) => dispatch({ type: 'SET_GRID', ...next })}
        onRepeat={(repeat) => dispatch({ type: 'SET_REPEAT', repeat })}
        onOptions={(options) => dispatch({ type: 'SET_OPTIONS', options })}
      />
      {state.ui.capNotice && <p className="warn">{STR.capNotice}</p>}

      <PatternControls
        pattern={design.pattern}
        onPattern={(pattern) => dispatch({ type: 'SET_PATTERN', pattern })}
        onReroll={() => dispatch({ type: 'REROLL', seed: randomSeed() })}
      />

      <PaletteGrid
        productId={design.productId}
        brush={state.ui.brush}
        allowed={design.pattern.allowedMaterials}
        onBrush={(brush) => dispatch({ type: 'SET_BRUSH', brush })}
        onToggleAllowed={toggleAllowed}
        shares={shares}
        solid={design.pattern.type === 'solid'}
        onShare={(id, share) =>
          dispatch({
            type: 'SET_PATTERN',
            pattern: { weights: setShare(design.pattern, allowedInPaletteOrder, id, share) },
          })
        }
        onAllowAll={() =>
          dispatch({
            type: 'SET_PATTERN',
            pattern: { allowedMaterials: [...materialIdsFor(design.productId)] },
          })
        }
      />

      {product.id === 'second-high' && (
        <div className="section">
          <h2>{STR.rotation}</h2>
          <div className="seg">
            <button
              className={state.ui.rotationTool === 'tile' ? 'active' : ''}
              title={STR.rotateTile}
              onClick={() => dispatch({ type: 'SET_ROTATION_TOOL', tool: state.ui.rotationTool === 'tile' ? null : 'tile' })}
            >
              {STR.rotateTile}
            </button>
            <button
              className={state.ui.rotationTool === 'row' ? 'active' : ''}
              title={STR.rotateRow}
              onClick={() => dispatch({ type: 'SET_ROTATION_TOOL', tool: state.ui.rotationTool === 'row' ? null : 'row' })}
            >
              {STR.rotateRow}
            </button>
            <button
              className={state.ui.rotationTool === 'column' ? 'active' : ''}
              title={STR.rotateColumn}
              onClick={() => dispatch({ type: 'SET_ROTATION_TOOL', tool: state.ui.rotationTool === 'column' ? null : 'column' })}
            >
              {STR.rotateColumn}
            </button>
          </div>
          <button className="btn" onClick={() => dispatch({ type: 'RESET_ROTATIONS' })}>
            {STR.resetRotations}
          </button>
        </div>
      )}

      <ModeToggle
        canUndo={state.past.length > 0}
        canRedo={state.future.length > 0}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        onReset={() => dispatch({ type: 'RESET', seed: randomSeed() })}
      />

      <SchedulePanel schedule={schedule} repeat={design.repeat} />

      <QuotePanel
        order={order}
        schedule={schedule}
        wastePct={design.wastePct}
        onWaste={(wastePct) => dispatch({ type: 'SET_WASTE', wastePct })}
      />

      <ShareButton design={design} />

      <ExportMenu ctx={{ ...scene, schedule, design, order }} requireLead={requireLead} />

      <RequestButtons
        scene={scene}
        design={design}
        product={product}
        schedule={schedule}
        order={order}
        requireLead={requireLead}
      />

      {pendingLead && (
        <LeadCaptureModal
          formatLabel={pendingLead.label}
          request={pendingLead.request}
          initialLead={lead}
          onSubmit={(next, cacheLead) => {
            setLead(cacheLead);
            // Sample and quote requests are only sent after the preview: RequestButtons counts those.
            if (pendingLead.request.mode === 'generic') countFormSent('download');
            const onReady = pendingLead.onReady;
            setPendingLead(null);
            onReady(next);
          }}
          onCancel={() => setPendingLead(null)}
        />
      )}
    </aside>
  );
}

const LEAD_KEY = 'pp-designer-lead';

function loadSessionLead(): ExportLead | null {
  try {
    const raw = sessionStorage.getItem(LEAD_KEY);
    return raw ? (JSON.parse(raw) as ExportLead) : null;
  } catch {
    return null;
  }
}

function saveSessionLead(lead: ExportLead): void {
  try {
    sessionStorage.setItem(LEAD_KEY, JSON.stringify(lead));
  } catch {
    // Storage blocked (private mode / third-party iframe): fall back to this page load only.
  }
}
