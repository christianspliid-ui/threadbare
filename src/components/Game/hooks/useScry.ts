import { useState, useCallback } from 'react';
import type { GameState } from '../../../types/gameState';
import type { AscendantArchetype } from '../../../types/influence';
import type { ScryState, Title } from '../../../types/scry';
import { withEssenceSpend } from '../../../engine/essenceMovement';
import {
  initializeCourt,
  assignAgentToPosition,
  demoteAgent,
} from '../../../engine/scry';

interface UseScryParams {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  archetype: AscendantArchetype;
  scryState: ScryState;
  setScryState: React.Dispatch<React.SetStateAction<ScryState>>;
}

export function useScry({ gameState, setGameState, archetype, scryState, setScryState }: UseScryParams) {
  const [scryVisible, setScryVisible] = useState(false);

  // Open scry callback (shared with hook and avatar HUD)
  const handleOpenScry = useCallback(() => {
    // The court is the god's own (the hunger's court, named on the naming screen).
    // It was always the High House, so a god told "your court is an Abyss" opened a
    // High House. Falls back to the High House when no identity is known.
    if (!scryState.initialized) {
      const courtType = gameState.ascendantIdentity?.courtType ?? 'high_house';
      setScryState(prev => initializeCourt(prev, courtType));
    }
    setScryVisible(true);
  }, [scryState.initialized, setScryState, gameState.ascendantIdentity?.courtType]);

  const handleScryAssign = useCallback((positionId: string, agentId: string, title: Title, cost: number) => {
    // Spend essence from primary sphere
    const primarySphere = archetype.sphereAlignment.primary;
    setGameState(prev => {
      const newPool = { ...prev.essencePool };
      if (newPool[primarySphere] >= cost) {
        newPool[primarySphere] -= cost;
      }
      // THR-2061 — a spend the player chose: files where the ▼ can see it.
      return { ...prev, ...withEssenceSpend(prev, newPool, 'spend_other') };
    });

    setScryState(prev => assignAgentToPosition(prev, positionId, agentId, title, cost, gameState.tick));
  }, [archetype, gameState.tick, setGameState, setScryState]);

  const handleScryDemote = useCallback((positionId: string) => {
    setScryState(prev => demoteAgent(prev, positionId, gameState.tick));
  }, [gameState.tick, setScryState]);

  const handleCloseScry = useCallback(() => {
    setScryVisible(false);
  }, []);

  const handleAvatarScryClick = useCallback(() => {
    handleOpenScry();
  }, [handleOpenScry]);

  return {
    scryState,
    scryVisible,
    handleOpenScry,
    handleScryAssign,
    handleScryDemote,
    handleCloseScry,
    handleAvatarScryClick,
  };
}
