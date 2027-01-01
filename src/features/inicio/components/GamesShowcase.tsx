import { useState } from "react";
import { CoverFlow, type CoverItem } from "@/components/CoverFlow";
import { COVERS, GAME_KINDS, GameCover, gameDesc, gameTitle, isChanceGame, type GameKind } from "@/features/minijuegos";
import { money } from "@/shared/format";
import { useLocale } from "@/shared/useLocale";
import { HOME_COPY, type StakeId } from "../domain/copy";
import { STAKE_AMOUNTS, STAKE_BASE, STAKE_PCTS, STAKE_PEOPLE, stakePreview, type StakePreview } from "../domain/stakePreview";

type GameCategory = "classic" | "brave";

function Arrow({ direction }: { direction: "prev" | "next" }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={direction === "prev" ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} />
    </svg>
  );
}

/** Carrusel de juegos y castigos interactivos de la landing. */
export function GamesShowcase() {
  const locale = useLocale();
  const t = HOME_COPY[locale];
  const [category, setCategory] = useState<GameCategory>("classic");
  const [game, setGame] = useState<GameKind>("reflejos");
  const [stake, setStake] = useState<StakeId>("recargo");
  const [pct, setPct] = useState(10);
  const [amount, setAmount] = useState(2_000);

  const kinds = GAME_KINDS.filter((g) => isChanceGame(g) === (category === "brave"));
  const items: CoverItem<GameKind>[] = kinds.map((g) => ({
    id: g,
    title: gameTitle(g, locale),
    text: gameDesc(g, "normal", locale),
    tint: COVERS[g].bg,
    cover: <GameCover game={g} />,
  }));
  const index = kinds.indexOf(game);
  const move = (step: number) => setGame(kinds[(index + step + kinds.length) % kinds.length]);
  const chooseCategory = (next: GameCategory) => {
    if (next === category) return;
    setCategory(next);
    setGame(next === "brave" ? "ruleta" : "reflejos");
  };
  const example = (shown: StakePreview) => {
    const otherPay = shown.othersPay[0];
    const discount = STAKE_BASE - otherPay;
    return (
      <div className="stake-example" aria-live="polite">
        <p className="eyebrow">{t.stakeExampleEyebrow}</p>
        <p className="stake-example-base">{t.stakeExampleBase(STAKE_PEOPLE, money(STAKE_BASE, "CLP"))}</p>
        <dl className="stake-rows">
          <div className="stake-row last">
            <dt>{t.stakeLast}</dt>
            <dd className="num">
              {money(shown.lastPays, "CLP")}
              <span className="stake-delta">+{money(shown.extra, "CLP")}</span>
            </dd>
          </div>
          <div className="stake-row others">
            <dt>{t.stakeOthers(STAKE_PEOPLE - 1)}</dt>
            <dd className="num">
              {money(otherPay, "CLP")} {t.stakeEach}
              <span className="stake-delta">−{money(discount, "CLP")} {t.stakeEach}</span>
            </dd>
          </div>
          <div className="stake-row total">
            <dt>{t.stakeTotal}</dt>
            <dd className="num">{money(shown.total, "CLP")}</dd>
          </div>
        </dl>
        <p className="stake-note">{t.stakeTotalNote}</p>
      </div>
    );
  };

  return (
    <section id="juegos" className="panel games" aria-labelledby="games-title">
      <div className="wide">
      <div className="games-head">
        <div>
          <p className="eyebrow">{t.gamesEyebrow}</p>
          <h2 id="games-title" className="sec">{t.gamesHeading}</h2>
        </div>
        <p className="games-intro">{t.gamesIntro}</p>
      </div>

      <div className="games-layout">
        <div className="games-showcase">
          <div className="games-carousel">
            <div className="tabs game-sections games-tabs" role="tablist" aria-label={t.gameSectionsAria}>
              <button
                type="button"
                role="tab"
                aria-selected={category === "classic"}
                className={`tab${category === "classic" ? " on" : ""}`}
                onClick={() => chooseCategory("classic")}
              >
                {t.classicsTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={category === "brave"}
                className={`tab${category === "brave" ? " on" : ""}`}
                onClick={() => chooseCategory("brave")}
              >
                {t.braveSection}
              </button>
            </div>
            <div className="games-stage">
              <CoverFlow
                key={category}
                legend={t.gamesLegendAria}
                name="juego-landing"
                hint={t.gamesHint}
                items={items}
                value={game}
                onChange={setGame}
              />
              <button type="button" className="games-arrow prev" aria-label={t.gamesPrev} onClick={() => move(-1)}>
                <Arrow direction="prev" />
              </button>
              <button type="button" className="games-arrow next" aria-label={t.gamesNext} onClick={() => move(1)}>
                <Arrow direction="next" />
              </button>
            </div>
          </div>
        </div>

        <div className="games-stakes">
          <p className="eyebrow">{t.surchargeEyebrow}</p>
          <h3 className="games-stakes-title">{t.surchargeHeading}</h3>
          <div className="stake-toggles" role="tablist" aria-label={t.stakeGroupAria}>
            {t.surcharges.map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={stake === option.id}
                aria-label={option.title}
                className="stake-toggle"
                onClick={() => setStake(option.id)}
              >
                {option.short}
              </button>
            ))}
          </div>
          <div className="stake-options">
            {t.surcharges.map((option) => (
              <section
                key={option.id}
                className={`stake-option${stake === option.id ? " active" : ""}${option.desc ? "" : " no-desc"}`}
                role="tabpanel"
                aria-label={option.title}
              >
                <div className="stake-head">
                  <p className="stake-title">{option.title}</p>
                  {option.desc && <p className="stake-desc">{option.desc}</p>}
                </div>
                <div className="stake-body">
                  {option.id === "recargo" && (
                    <>
                      <div className="stake-chips" role="group" aria-label={t.stakePctAria}>
                        {STAKE_PCTS.map((value) => (
                          <button
                            key={value}
                            type="button"
                            className="stake-chip num"
                            aria-pressed={pct === value}
                            onClick={() => setPct(value)}
                          >
                            {value}%
                          </button>
                        ))}
                      </div>
                      {example(stakePreview("recargo", pct))}
                    </>
                  )}
                  {option.id === "monto" && (
                    <>
                      <div className="stake-chips" role="group" aria-label={t.stakeAmountAria}>
                        {STAKE_AMOUNTS.map((value) => (
                          <button
                            key={value}
                            type="button"
                            className="stake-chip num"
                            aria-pressed={amount === value}
                            onClick={() => setAmount(value)}
                          >
                            {money(value, "CLP")}
                          </button>
                        ))}
                      </div>
                      {example(stakePreview("monto", amount))}
                    </>
                  )}
                  {option.id === "valientes" && (
                    <div className="stake-brave">
                      {(["ruleta", "moneda"] as const).map((g) => (
                        <div key={g} className="stake-brave-game">
                          <span className="stake-brave-cover"><GameCover game={g} /></span>
                          <div>
                            <p className="stake-brave-name">{gameTitle(g, locale)}</p>
                            <p className="stake-brave-tag">{g === "ruleta" ? t.tagRoulette : t.tagCoin}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
