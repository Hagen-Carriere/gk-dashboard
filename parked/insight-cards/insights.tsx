/**
 * Tactical insight annotations for prominent keepers.
 *
 * Keyed by player_id. Each keeper can have insights for different
 * sections (shot_stopping, distribution, sweeping, overview).
 *
 * These follow the pattern: Observation → Mechanism → Implication.
 */

import React from "react";

interface KeeperInsights {
  overview?: React.ReactNode;
  shot_stopping?: React.ReactNode;
  distribution?: React.ReactNode;
  sweeping?: React.ReactNode;
}

export const INSIGHTS: Record<number, KeeperInsights> = {
  // Thibaut Courtois — Belgium
  3509: {
    overview: (
      <>
        Courtois finished the 2018 World Cup as the best-performing keeper by
        goals minus xG, conceding 6 goals from shots worth 9.3 xG across 7
        matches. The Golden Glove was earned, not inherited from Belgium&apos;s
        defense — he faced 107 shots, third-most in the tournament, and stopped
        the ones that mattered.
      </>
    ),
    shot_stopping: (
      <>
        The shot map tells a specific story about how teams attacked Courtois.
        His saves cluster outside the penalty area and in wide positions — he
        was comfortable dealing with shots from range and angles. The goals he
        conceded came predominantly from central areas inside the box, where the
        xG values were highest. That&apos;s not a weakness in his game; it&apos;s the
        nature of high-quality chances. A goalkeeper conceding goals on shots
        worth 0.3+ xG is conceding goals that are expected to go in. The
        question is always whether they&apos;re stopping the ones below that
        threshold, and Courtois was.
      </>
    ),
    distribution: (
      <>
        Courtois&apos;s distribution profile sits in the bottom third of the
        tournament on short pass accuracy and progressive passing. That looks
        like a limitation until you consider Belgium&apos;s buildup structure.
        Alderweireld and Vertonghen — both comfortable on the ball — handled
        first-phase possession. Courtois&apos;s job was to get the ball to them
        quickly, not to play through the press himself. His low progressive pass
        rate reflects a tactical decision, not a technical deficiency. When he
        did go long, the completion rate was low, but Belgium&apos;s front line
        (Hazard, Lukaku, De Bruyne) won enough second balls that the
        risk-reward worked.
      </>
    ),
  },

  // Hugo Lloris — France
  3099: {
    overview: (
      <>
        Lloris won the World Cup with a goals minus xG of +0.2 — essentially
        league-average performance relative to the shots he faced. That&apos;s not a
        criticism. France&apos;s defense was structured so well that Lloris faced
        only 63 shots in 6 matches, the fewest of any keeper who reached the
        quarterfinals. His save percentage of 64.7% looks modest, but it&apos;s
        calculated against shots that were disproportionately high-quality: when
        teams did get through France&apos;s block, they created genuine chances.
      </>
    ),
    shot_stopping: (
      <>
        The goal frame shows Lloris conceding across all zones without a clear
        weak spot, which is what you&apos;d expect from a keeper facing a small
        sample of high-xG shots. The notable entry is the Mandžukić goal in the
        final — a goalkeeper error from a back-pass that inflated his goals
        conceded by one. Remove that, and his tournament numbers shift from
        slightly below average to slightly above. One mistake in a final
        distorts a six-match sample. That&apos;s the limitation of small-tournament
        data, and it&apos;s worth flagging rather than pretending the numbers tell a
        clean story.
      </>
    ),
  },

  // Jordan Pickford — England
  3468: {
    overview: (
      <>
        Pickford played every minute of England&apos;s 7-match run to the
        semifinals, facing 88 shots — second-most among keepers who played 5+
        games. His -1.0 goals minus xG represents solid if unspectacular
        overperformance, with the tournament&apos;s lasting image being his penalty
        save against Colombia in the Round of 16.
      </>
    ),
    distribution: (
      <>
        Pickford&apos;s 69% pass completion rate was above average for the
        tournament, and the pass map shows why. England&apos;s buildup under
        Southgate asked the goalkeeper to distribute short to the center-backs,
        who then carried the ball forward. Pickford&apos;s short pass accuracy was
        high and his distribution direction was heavily weighted toward the
        center — consistent with a keeper feeding a back three rather than
        launching long balls. Compare that to Courtois, whose distribution
        skewed long: two different tactical systems producing two different
        distribution profiles from their goalkeepers, neither one better than
        the other in isolation.
      </>
    ),
  },
};
