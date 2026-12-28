import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GripVertical, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchContacts } from "../api/contacts";
import {
  createDeal,
  fetchPipeline,
  moveDeal,
} from "../api/deals";
import { fetchOrganizations } from "../api/organizations";
import type { Deal, DealPayload, PipelineColumn, PipelineData } from "../api/types";
import { Badge, LateBadge } from "../components/Badge";
import { DealFormModal } from "../components/DealFormModal";
import { ErrorBanner } from "../components/ErrorBanner";
import { formatShortDate, formatUSD } from "../lib/format";
import {
  OPEN_STAGES,
  STAGE_DEFAULT_PROB,
  STAGE_META,
  type DealStage,
} from "../lib/stages";

const COLUMN_PREFIX = "column:";

function columnDropId(stage: DealStage): string {
  return `${COLUMN_PREFIX}${stage}`;
}

function DealCardContent({
  deal,
  dragging = false,
}: {
  deal: Deal;
  dragging?: boolean;
}) {
  const stageMeta = STAGE_META[deal.stage];
  return (
    <div
      className={[
        "flex flex-col gap-2 rounded-[13px] p-3.5 transition-shadow",
        deal.is_late ? "bg-[#FFF8FA]" : "bg-surface",
        dragging
          ? "shadow-[var(--shadow-drag)]"
          : "shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-hover)]",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/deals/${deal.id}`}
          onClick={(e) => e.stopPropagation()}
          className="text-[13px] font-bold leading-snug text-midnight hover:text-cerulean-text hover:underline"
        >
          {deal.name}
        </Link>
        <span
          className="mt-0.5 shrink-0 text-[#8BA0A8]"
          aria-hidden="true"
        >
          <GripVertical className="h-4 w-4" />
        </span>
      </div>

      <p className="truncate text-[11.5px] text-ink-muted">
        {deal.organization_name || "—"}
      </p>

      <div className="flex items-center justify-between gap-2">
        <span className="mono text-[14px] font-semibold text-midnight">
          {formatUSD(deal.value)}
        </span>
        <span className="mono text-[11.5px] font-medium text-ink-muted">
          {deal.probability}%
        </span>
      </div>

      <div className="h-1 overflow-hidden rounded-full bg-page">
        <span
          className="block h-full rounded-full"
          style={{
            width: `${deal.probability}%`,
            backgroundColor: deal.is_late ? "#EF476F" : stageMeta.color,
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <span
          className={`mono text-[11px] ${
            deal.is_late ? "font-semibold text-raspberry-text" : "text-ink-muted"
          }`}
        >
          {formatShortDate(deal.close_date)}
        </span>
        {deal.is_late && <LateBadge />}
      </div>
    </div>
  );
}

function SortableDealCard({ deal }: { deal: Deal }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: deal.id,
    data: { deal, stage: deal.stage },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      data-testid={`deal-card-${deal.id}`}
      className="cursor-grab touch-none active:cursor-grabbing"
    >
      <DealCardContent deal={deal} />
    </div>
  );
}

function PipelineTrack({
  column,
  onAddDeal,
}: {
  column: PipelineColumn;
  onAddDeal: (stage: DealStage) => void;
}) {
  const meta = STAGE_META[column.stage];
  const { setNodeRef, isOver } = useDroppable({
    id: columnDropId(column.stage),
    data: { stage: column.stage },
  });

  return (
    <div
      ref={setNodeRef}
      data-testid={`pipeline-column-${column.stage}`}
      className={[
        "flex min-h-[260px] min-w-[208px] flex-col gap-2.5 rounded-[18px] p-2.5 transition-colors",
        isOver ? "bg-[#D9E5E8]" : "bg-track",
      ].join(" ")}
    >
      <div
        className="flex flex-col gap-1.5 rounded-xl px-3 py-2.5"
        style={{ backgroundColor: meta.softBg }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="flex items-center gap-1.5 text-[13px] font-bold"
            style={{ color: meta.textColor }}
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: meta.color }}
              aria-hidden="true"
            />
            {column.stage}
          </span>
          <span
            data-testid={`col-count-${column.stage}`}
            className="mono text-[11.5px] font-bold text-midnight"
          >
            {column.deal_count}
          </span>
        </div>
        <div className="mono flex items-baseline justify-between gap-1 text-[11.5px]">
          <strong
            data-testid={`col-total-${column.stage}`}
            className="text-midnight"
          >
            {formatUSD(column.total_value)}
          </strong>
          <span
            data-testid={`col-exp-${column.stage}`}
            style={{ color: meta.textColor }}
          >
            {column.is_open && column.expected_revenue !== null
              ? `exp ${formatUSD(column.expected_revenue)}`
              : "closed"}
          </span>
        </div>
      </div>

      <SortableContext
        items={column.deals.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-1 flex-col gap-2.5">
          {column.deals.map((deal) => (
            <SortableDealCard key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>

      <button
        type="button"
        onClick={() => onAddDeal(column.stage)}
        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-[10px] py-2 text-[12.5px] font-semibold text-ink-muted transition-colors hover:bg-surface/70 hover:text-midnight"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
        Add deal
      </button>
    </div>
  );
}

function computeOptimisticBoard(
  board: PipelineData,
  dealId: number,
  targetStage: DealStage,
  targetPosition: number,
): PipelineData {
  let movingDeal: Deal | null = null;
  const cols = board.columns.map((c) => {
    const remaining = c.deals.filter((d) => {
      if (d.id === dealId) {
        movingDeal = { ...d };
        return false;
      }
      return true;
    });
    return { ...c, deals: remaining };
  });

  if (!movingDeal) return board;
  const moved: Deal = movingDeal;
  const stageChanged = moved.stage !== targetStage;
  const updatedDeal: Deal = {
    ...moved,
    stage: targetStage,
    probability: stageChanged
      ? STAGE_DEFAULT_PROB[targetStage]
      : moved.probability,
    is_late:
      OPEN_STAGES.includes(targetStage) ? moved.is_late : false,
  };

  const targetCol = cols.find((c) => c.stage === targetStage);
  if (targetCol) {
    const clampedPos = Math.max(
      0,
      Math.min(targetPosition, targetCol.deals.length),
    );
    targetCol.deals.splice(clampedPos, 0, updatedDeal);
  }

  let openCount = 0;
  let openTotal = 0;
  let openExp = 0;
  let lateCount = 0;

  const finalColumns = cols.map((col) => {
    const reindexed = col.deals.map((d, idx) => ({ ...d, position: idx }));
    const totalValue = reindexed.reduce((sum, d) => sum + d.value, 0);
    const colExp = col.is_open
      ? Math.round(
          reindexed.reduce((sum, d) => sum + (d.value * d.probability) / 100, 0),
        )
      : null;

    if (col.is_open) {
      openCount += reindexed.length;
      openTotal += totalValue;
      openExp += reindexed.reduce(
        (sum, d) => sum + (d.value * d.probability) / 100,
        0,
      );
      lateCount += reindexed.filter((d) => d.is_late).length;
    }

    return {
      ...col,
      deals: reindexed,
      deal_count: reindexed.length,
      total_value: totalValue,
      expected_revenue: colExp,
    };
  });

  return {
    open_deal_count: openCount,
    open_total_value: openTotal,
    open_expected_revenue: Math.round(openExp),
    late_deal_count: lateCount,
    columns: finalColumns,
  };
}

export function PipelinePage() {
  const queryClient = useQueryClient();
  const [activeDeal, setActiveDeal] = useState<Deal | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [addModalStage, setAddModalStage] = useState<DealStage | null>(null);

  const pipelineQuery = useQuery({
    queryKey: ["pipeline"],
    queryFn: fetchPipeline,
  });

  const orgsQuery = useQuery({
    queryKey: ["organizations", ""],
    queryFn: () => fetchOrganizations(),
  });

  const contactsQuery = useQuery({
    queryKey: ["contacts", "", "all"],
    queryFn: () => fetchContacts(),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const moveMutation = useMutation({
    mutationFn: ({
      dealId,
      stage,
      position,
    }: {
      dealId: number;
      stage: DealStage;
      position: number;
    }) => moveDeal(dealId, stage, position),
    onMutate: async ({ dealId, stage, position }) => {
      setMoveError(null);
      await queryClient.cancelQueries({ queryKey: ["pipeline"] });
      const previous = queryClient.getQueryData<PipelineData>(["pipeline"]);
      if (previous) {
        queryClient.setQueryData(
          ["pipeline"],
          computeOptimisticBoard(previous, dealId, stage, position),
        );
      }
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["pipeline"], context.previous);
      }
      setMoveError(
        err instanceof Error ? err.message : "Could not move deal.",
      );
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["pipeline"], data.board);
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["deal", data.deal.id] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  const addDealMutation = useMutation({
    mutationFn: (payload: DealPayload) => createDeal(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  const dealLookup = useMemo(() => {
    const map = new Map<number, { deal: Deal; stage: DealStage; index: number }>();
    pipelineQuery.data?.columns.forEach((col) => {
      col.deals.forEach((d, idx) => {
        map.set(d.id, { deal: d, stage: col.stage, index: idx });
      });
    });
    return map;
  }, [pipelineQuery.data]);

  function handleDragStart(event: DragStartEvent) {
    const entry = dealLookup.get(Number(event.active.id));
    setActiveDeal(entry?.deal ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDeal(null);
    const { active, over } = event;
    if (!over || !pipelineQuery.data) return;

    const dealId = Number(active.id);
    const sourceEntry = dealLookup.get(dealId);
    if (!sourceEntry) return;

    const overId = String(over.id);
    let targetStage: DealStage;
    let targetPosition: number;

    if (overId.startsWith(COLUMN_PREFIX)) {
      targetStage = overId.slice(COLUMN_PREFIX.length) as DealStage;
      const col = pipelineQuery.data.columns.find((c) => c.stage === targetStage);
      targetPosition = col ? col.deals.filter((d) => d.id !== dealId).length : 0;
    } else {
      const overEntry = dealLookup.get(Number(over.id));
      if (!overEntry) return;
      targetStage = overEntry.stage;
      targetPosition = overEntry.index;
    }

    if (
      sourceEntry.stage === targetStage &&
      sourceEntry.index === targetPosition
    ) {
      return;
    }

    moveMutation.mutate({ dealId, stage: targetStage, position: targetPosition });
  }

  if (pipelineQuery.isError) {
    return (
      <ErrorBanner
        message={
          pipelineQuery.error instanceof Error
            ? pipelineQuery.error.message
            : "Could not load pipeline."
        }
        onRetry={() => pipelineQuery.refetch()}
      />
    );
  }

  const board = pipelineQuery.data;
  if (!board) {
    return (
      <div className="rounded-[22px] bg-surface p-8 text-ink-muted shadow-[var(--shadow-card)]">
        Loading pipeline...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 px-0.5 pt-1">
        <div>
          <p className="font-serif text-[20px] italic leading-tight text-ink-muted">
            Six-stage sales board
          </p>
          <h1 className="mt-0.5 text-[32px] font-bold tracking-[-0.03em] text-midnight">
            Pipeline
          </h1>
        </div>
        <div className="mono rounded-full bg-surface px-3.5 py-1.5 text-[12px] text-ink-muted shadow-[var(--shadow-card)]">
          Drag between stages or reorder inside any column
        </div>
      </div>

      {/* Open-only summary strip */}
      <div
        data-testid="pipeline-summary"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] bg-surface px-6 py-4 shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center gap-7">
          <div className="flex items-baseline gap-2.5">
            <span className="text-[12.5px] font-semibold text-ink-muted">
              Open value
            </span>
            <span
              data-testid="open-total-value"
              className="mono text-[20px] font-semibold text-midnight"
            >
              {formatUSD(board.open_total_value)}
            </span>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-[12.5px] font-semibold text-ink-muted">
              Expected revenue
            </span>
            <span
              data-testid="open-expected-revenue"
              className="mono text-[20px] font-semibold text-sea-green-text"
            >
              {formatUSD(board.open_expected_revenue)}
            </span>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-[12.5px] font-semibold text-ink-muted">
              Open deals
            </span>
            <span
              data-testid="open-deal-count"
              className="mono text-[20px] font-semibold text-midnight"
            >
              {board.open_deal_count}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {board.late_deal_count > 0 && (
            <Badge tone="raspberry">
              {board.late_deal_count} late{" "}
              {board.late_deal_count === 1 ? "deal" : "deals"}
            </Badge>
          )}
          <Badge tone="slate">Open deals only</Badge>
        </div>
      </div>

      {moveError && <ErrorBanner message={moveError} />}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[1320px] grid-cols-6 items-start gap-3 min-[1420px]:min-w-0">
            {board.columns.map((col) => (
              <PipelineTrack
                key={col.stage}
                column={col}
                onAddDeal={(stage) => setAddModalStage(stage)}
              />
            ))}
          </div>
        </div>

        <DragOverlay>
          {activeDeal ? (
            <div className="w-[220px] rotate-1">
              <DealCardContent deal={activeDeal} dragging />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <DealFormModal
        open={addModalStage !== null}
        defaultStage={addModalStage ?? "New"}
        organizations={orgsQuery.data ?? []}
        contacts={contactsQuery.data ?? []}
        onClose={() => setAddModalStage(null)}
        onSubmit={async (payload) => {
          await addDealMutation.mutateAsync(payload);
        }}
      />
    </div>
  );
}
