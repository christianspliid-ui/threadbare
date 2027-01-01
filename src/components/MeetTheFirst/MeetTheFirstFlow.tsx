import { useState, useCallback, useEffect, useMemo } from 'react';
import type {
  MeetingEncounterResult,
  NarrativeCandidate,
  SparkVision,
  DilemmaChoiceRecord,
  DilemmaInstance,
  FormativeOutcome,
  FormativeTest,
  BondOutcome,
} from '../../types/meetingEncounter';
import type { AscendantIdentity } from '../../types/remembrance';
import type { WorldGraph, SphereName } from '../../types/graph';
import type { CultureIdentity } from '../../types/culture';
import { getActorCultures } from '../../engine/graphQueries';
import { SensingBeat } from './SensingBeat';
import { TestingBeat } from './TestingBeat';
import { FormativeTestBeat, type ConvertedTest } from './FormativeTestBeat';
import { SparkBeat } from './SparkBeat';
import { BondBeat } from './BondBeat';
import { generateNarrativeCandidates, generateSparkVisions, bindSparkVisionsToCandidate, buildNarrativeResult, selectDilemmasScored, applyMeetingOutcomes } from '../../engine/meetingEncounter';
import { buildLensFromIdentity } from '../../engine/ascendantLens';
import { ENRICHED_DILEMMA_LIBRARY } from '../../data/meeting-dilemma-library';
import { MEETING_BOND_TEST } from '../../data/meeting-bond-test';
import { clearMeetingDebugState, publishMeetingDebugState } from './meetingDebugState';
import { selectFormativeFateLine } from '../../engine/meetingFateLine';
import { coldOpenHand, coldOpenSceneFor } from '../../engine/coldOpen';
import { DILEMMA_TEMPLATES } from '../../data/meeting-content';
import { SENSING_OPENING_PROSE, SENSING_OPENING_FALLBACK } from '../../data/meeting-narrative-prose';
import type { NudgeSpendRequest } from '../Game/encounter-stage/nudgeCommit';
import { Overlay } from '../shared/Overlay';
import { surfaceHomeProps } from '../shared/surfaceHomes';

/** The ceremony answers no implicit close: only its own beats move it on. */
const STAY_OPEN = () => {};

type MeetBeat = 'sensing' | 'testing' | 'spark' | 'bond';

/** Scenes the cold open plays before the map: one. */
const COLD_OPEN_SCENES = 1;

interface MeetTheFirstFlowProps {
  ascendantIdentity: AscendantIdentity;
  graph: WorldGraph;
  ascendantId: string;
  locationId: string;
  seed: number;
  tick: number;
  /**
   * Ascendant's essence pool, per sphere (THR-868). Priced nudge cards dim with
   * their reason when the pool cannot cover them; an absent pool dims every
   * priced card rather than throwing, leaving the free options playable.
   */
  essencePool?: Readonly<Record<string, number>>;
  /**
   * THR-1706 — charge a committed test hand against the live pool. The meeting
   * previewed its spend and never made it; the owner of `essencePool` writes it.
   */
  onSpendEssence?: (testIndex: number, requests: NudgeSpendRequest[]) => void;
  onComplete: (result: MeetingEncounterResult) => void;
  onClose: () => void;
  /**
   * The cold open (2026-12-11): the mortal was chosen before the world woke. The flow
   * skips the choosing, plays her first scene with a three-card hand, asks what she
   * will become, and bonds without the second card scene.
   */
  pinnedCandidate?: NarrativeCandidate;
}

export function MeetTheFirstFlow({
  ascendantIdentity,
  graph,
  ascendantId,
  locationId,
  seed,
  tick,
  essencePool,
  onSpendEssence,
  onComplete,
  onClose,
  pinnedCandidate,
}: MeetTheFirstFlowProps) {
  const coldOpen = pinnedCandidate !== undefined;
  const [beat, setBeat] = useState<MeetBeat>(coldOpen ? 'testing' : 'sensing');

  // Accumulated state
  const [selectedCandidate, setSelectedCandidate] = useState<NarrativeCandidate | null>(null);
  const [selectedCandidateIndex, setSelectedCandidateIndex] = useState(0);
  const [dilemmaChoices, setDilemmaChoices] = useState<DilemmaChoiceRecord[]>([]);
  const [formativeOutcomes, setFormativeOutcomes] = useState<FormativeOutcome[]>([]);
  const [selectedVision, setSelectedVision] = useState<SparkVision | null>(null);

  const hungerId = ascendantIdentity.hungerId;
  const primarySphere = ascendantIdentity.sphereAlignment.primary;
  const locationNode = graph.getNode(locationId);
  const locationName = locationNode?.name ?? 'the settlement';
  const locationSubtype = (locationNode?.properties.locationSubtype as string) ?? 'village';

  // Resolve culture identity from location's belongs_to edges
  const locationCultures = useMemo(
    () => getActorCultures(graph, locationId),
    [graph, locationId],
  );
  const cultureId = locationCultures.length > 0 ? locationCultures[0].culture.id : 'default';
  const cultureIdentity = locationCultures.length > 0
    ? locationCultures[0].culture.properties.cultureIdentity as CultureIdentity | undefined
    : undefined;
  const foundationBias = cultureIdentity?.foundationBias;
  const primaryCultureSphere = cultureIdentity?.veneratedSpheres[0];

  // Generate candidates (memoized on seed + hunger)
  const candidates = useMemo(
    () => generateNarrativeCandidates(hungerId, cultureId, seed, foundationBias, primaryCultureSphere),
    [hungerId, cultureId, seed, foundationBias, primaryCultureSphere],
  );

  // The cold open's mortal was drawn before any place existed; she belongs to this one.
  useEffect(() => {
    if (pinnedCandidate && !selectedCandidate) setSelectedCandidate({ ...pinnedCandidate, cultureId });
  }, [pinnedCandidate, selectedCandidate, cultureId]);

  // Opening prose
  const openingProse = SENSING_OPENING_PROSE[hungerId] ?? SENSING_OPENING_FALLBACK;

  // ─── Beat handlers ───

  const handleSensingSelect = useCallback((candidate: NarrativeCandidate, index: number) => {
    setSelectedCandidate(candidate);
    setSelectedCandidateIndex(index);
    setBeat('testing');
  }, []);

  const handleTestingComplete = useCallback((choices: DilemmaChoiceRecord[]) => {
    setDilemmaChoices(choices);
    setBeat('spark');
  }, []);

  const handleFormativeComplete = useCallback((outcomes: FormativeOutcome[]) => {
    setFormativeOutcomes(outcomes);
    setBeat('spark');
  }, []);

  const handleSparkSelect = useCallback((vision: SparkVision, _index: number) => {
    setSelectedVision(vision);
    setBeat('bond');
  }, []);
  // The cold open: reaching for her was the bond. Choosing her path completes the meeting.
  const [coldOpenReady, setColdOpenReady] = useState(false);
  const handleColdOpenSpark = useCallback((vision: SparkVision, _index: number) => {
    setSelectedVision(vision);
    setColdOpenReady(true);
  }, []);

  // The god's own lens — built from the remembrance identity the player
  // authored, which is what makes the chosen Hunger weigh the deal (THR-1213
  // slice 2). Before this the only lens in the tree read *archetype* spheres
  // and nothing consumed it.
  const lens = useMemo(() => buildLensFromIdentity(ascendantIdentity), [ascendantIdentity]);

  // Generate dilemmas for the selected candidate
  const dilemmaSelection = useMemo(() => {
    if (!selectedCandidate) return null;
    const templates = ENRICHED_DILEMMA_LIBRARY.length > 0 ? [...ENRICHED_DILEMMA_LIBRARY] : DILEMMA_TEMPLATES;
    return selectDilemmasScored(
      templates,
      selectedCandidate.primaryReach,
      selectedCandidate.secondaryReach,
      selectedCandidate.sphere,
      selectedCandidate.archetypeId,
      locationSubtype,
      seed + 1,
      lens,
      // THR-2196 — a dilemma that casts the mortal in a trade is dealt only to
      // a candidate of that trade, so the meeting and the bonded sheet agree.
      selectedCandidate.trade?.role,
    );
  }, [selectedCandidate, locationSubtype, seed, lens]);

  // The cold open plays the scene written for her own moment, when there is one.
  const openingScene = useMemo(
    () => (coldOpen ? coldOpenSceneFor(selectedCandidate?.vignetteId) : null),
    [coldOpen, selectedCandidate],
  );
  const dilemmas = useMemo(
    () => (openingScene ? [openingScene] : dilemmaSelection?.dilemmas ?? []),
    [openingScene, dilemmaSelection],
  );

  const handleBondComplete = useCallback((
    editedName: string | undefined,
    resolvedBond?: BondOutcome,
  ) => {
    if (!selectedCandidate || !selectedVision) return;

    const base = buildNarrativeResult({
      candidate: selectedCandidate,
      vision: selectedVision,
      dilemmaChoices,
      editedName,
      locationId,
      ascendantSphere: primarySphere,
      tick,
    });

    // Formative + bond outcomes fold into the result here rather than inside
    // `buildNarrativeResult`: that function is shared with the legacy path,
    // which has no outcomes to apply. `applyMeetingOutcomes` is a no-op on
    // empty inputs, so an unconverted run produces a byte-identical result.
    const result = applyMeetingOutcomes(base, formativeOutcomes, resolvedBond);

    // Set the candidate index in the record
    result.meetingChoiceRecord.candidateIndex = selectedCandidateIndex;

    // Why this god got these tests, persisted alongside what they chose to do
    // about them (THR-1213 slice 2). Selection runs flow-time, not in the tick
    // loop, so this record is the inspectability channel in place of a trace.
    if (dilemmaSelection && !openingScene) {
      result.meetingChoiceRecord.dilemmaSelection = dilemmaSelection.record;
    }

    onComplete(result);
  }, [
    selectedCandidate,
    selectedVision,
    dilemmaChoices,
    formativeOutcomes,
    locationId,
    primarySphere,
    tick,
    selectedCandidateIndex,
    dilemmaSelection,
    openingScene,
    onComplete,
  ]);

  // Converted subset of this run's dilemmas, in draw order. Presence of `test`
  // is the whole branch condition — a partially-converted library yields a
  // partially-converted run, which is the point of per-template rollout.
  const convertedTests = useMemo<ConvertedTest[]>(
    () => {
      const converted = dilemmas
        .filter((d): d is DilemmaInstance & { test: FormativeTest } => d.test != null)
        .map((instance) => ({ instance, test: instance.test }));
      if (!coldOpen) return converted;
      // The cold open plays one scene, with three cards: a new player's first hand.
      return converted.slice(0, COLD_OPEN_SCENES).map(({ instance, test }) => {
        const trimmed = { ...test, nudges: coldOpenHand(test.nudges) };
        return { instance: { ...instance, test: trimmed }, test: trimmed };
      });
    },
    [dilemmas, coldOpen],
  );

  // The cold open's bond: fired once, after the path is chosen (the callback reads the vision).
  useEffect(() => {
    if (coldOpenReady && selectedVision) {
      setColdOpenReady(false);
      handleBondComplete(undefined, undefined);
    }
  }, [coldOpenReady, selectedVision, handleBondComplete]);

  // Publish the flow's position for `__DEBUG.getMeetingState()`. Observation
  // only — nothing in the game reads it, and the snapshot is cleared on unmount
  // so a finished run cannot be mistaken for a live one.
  useEffect(() => {
    publishMeetingDebugState({
      beat,
      candidateName: selectedCandidate?.name,
      dilemmaIds: dilemmas.map((d) => d.templateId),
      convertedCount: convertedTests.length,
      usingFormativeTests: convertedTests.length > 0,
      formativeOutcomes: formativeOutcomes.map((o) => ({
        templateId: o.templateId,
        band: o.band,
        writtenPole: o.writtenPole,
        netLean: o.netLean,
        shift: o.shift,
        playedNudgeIds: [...o.playedNudgeIds],
        baseForecastTier: o.baseForecastTier,
        handForecastTier: o.handForecastTier,
        fateLineKey: selectFormativeFateLine(o, selectedCandidate?.name ?? '').key,
      })),
    });
  }, [beat, selectedCandidate, dilemmas, convertedTests, formativeOutcomes]);

  useEffect(() => clearMeetingDebugState, []);

  // Generate spark visions for the selected candidate, each carrying the
  // candidate's own portrait (THR-1712) — the path cards and the binding card
  // show the person the player chose, not the catalog's stock figure.
  const sparkVisions = useMemo(() => {
    if (!selectedCandidate) return [];
    return bindSparkVisionsToCandidate(
      generateSparkVisions(selectedCandidate.primaryReach, primarySphere, seed + 2),
      selectedCandidate,
    );
  }, [selectedCandidate, primarySphere, seed]);

  return (
    // Meet the First is a full-screen ceremony (THR-1829's third home, THR-1884):
    // the void backdrop is its ground, and no implicit close ends it.
    <Overlay
      open
      onClose={STAY_OPEN}
      label="Meet the First"
      {...surfaceHomeProps('meet-the-first')}
      closeOnEscape={false}
      closeOnBackdrop={false}
      animation="none"
      surfaceClassName="relative"
    >
      {beat === 'sensing' && (
        <SensingBeat
          candidates={candidates}
          openingProse={openingProse}
          onSelect={handleSensingSelect}
        />
      )}

      {/* Data-presence branching (THR-868): a run whose selected dilemmas carry
          formative tests plays the nudge beat; one drawn entirely from
          unconverted templates falls back to the legacy choice scene. The
          fallback stays load-bearing until the library conversion completes —
          it is the fail-soft path, not dead code. */}
      {beat === 'testing' && selectedCandidate && convertedTests.length > 0 && (
        <FormativeTestBeat
          candidate={selectedCandidate}
          tests={convertedTests}
          locationName={locationName}
          essencePool={essencePool}
          primarySphere={primarySphere}
          onSpendEssence={onSpendEssence}
          seed={seed + 3}
          onComplete={handleFormativeComplete}
        />
      )}

      {beat === 'testing' && selectedCandidate && convertedTests.length === 0 && (
        <TestingBeat
          candidate={selectedCandidate}
          dilemmas={dilemmas}
          locationName={locationName}
          onComplete={handleTestingComplete}
        />
      )}

      {beat === 'spark' && (
        <SparkBeat
          visions={sparkVisions}
          primarySphere={primarySphere}
          onSelect={coldOpen ? handleColdOpenSpark : handleSparkSelect}
          subjectName={selectedCandidate?.name}
          subjectGender={selectedCandidate?.gender}
        />
      )}

      {beat === 'bond' && selectedCandidate && selectedVision && (
        <BondBeat
          candidate={selectedCandidate}
          vision={selectedVision}
          hungerId={hungerId}
          primarySphere={primarySphere}
          bondTest={MEETING_BOND_TEST}
          essencePool={essencePool}
          onSpendEssence={onSpendEssence}
          seed={seed + 4}
          onComplete={handleBondComplete}
        />
      )}
    </Overlay>
  );
}
