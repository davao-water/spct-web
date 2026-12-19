import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import seal from "../../../assets/logo/spct-seal.png";
import type { DisplayScene, ILiveStats, IRaffleSlide } from "../../../models/data/spct/spct.eventday.response";
import * as s from "../../../styles/spct/display.css";
import { formatCount } from "../../../utils/format.utils";
import { phtClock } from "../../../utils/spct.display.utils";

/** What one slide shows. Only fields the audience may see: counts, batches, approved names. */
export type ISlide =
  | { kind: "hold"; slogan: string | null }
  | { kind: "closed" }
  | {
      kind: "scene";
      scene: DisplayScene;
      stats: ILiveStats;
      program: string;
      upNext: string;
      notice: string;
      /** Winner names are already null unless the operator shares them. */
      raffle: IRaffleSlide | null;
      sponsors: string[];
    };

type IProps = {
  slide: ISlide;
  /** The event's title, beside the seal. */
  title: string;
  /** The host batch for the bottom bar ("DosMildos / 2002"). */
  host?: { label: string; batch: number };
  venue?: string;
  /** Server-corrected time for the clock (ms). */
  now: number;
  /** Fill the parent (the venue screen) rather than sit in a 16:9 box. */
  fill?: boolean;
  /** A notice drawn between the brand and the clock, at the canvas's scale (the stale-data warning). */
  warning?: { title: string; detail: string };
  /** Overlays inside the box (the screen's tools). */
  children?: ReactNode;
  label?: string;
};

const CANVAS_W = 1280;
const CANVAS_H = 720;
/** The space between the brand row and the bottom bar a slide's body may use. */
const BODY_ROOM = 470;

const Title = ({ text }: { text: string }) => <h2 className={text.length > 32 ? `${s.title} ${s.titleLong}` : s.title}>{text}</h2>;

const SceneBody = ({ slide, title, host }: { slide: ISlide; title: string; host?: IProps["host"] }) => {
  if (slide.kind === "hold") {
    return (
      <>
        <Title text={title} />
        {slide.slogan && <div className={s.next}>{slide.slogan}</div>}
      </>
    );
  }
  if (slide.kind === "closed") {
    return (
      <>
        <Title text="The display is paused" />
        <div className={s.next}>Updates will be back shortly.</div>
      </>
    );
  }
  const { stats } = slide;
  switch (slide.scene) {
    case "attendance":
      return (
        <>
          <Title text="Welcome home, Petreans!" />
          <div className={s.big}>{formatCount(stats.present)}</div>
          <div>Petreans checked in</div>
          <div className={s.stats}>
            <div className={s.statBox}>
              <b className={s.statValue}>{formatCount(stats.registered)}</b>Registered
            </div>
            <div className={s.statBox}>
              <b className={s.statValue}>{stats.percent}%</b>Attendance
            </div>
            <div className={s.statBox}>
              <b className={s.statValue}>{formatCount(stats.batchesPresent)}</b>Batches present
            </div>
          </div>
        </>
      );
    case "batches": {
      const lead = stats.topBatches[0]?.n || 1;
      return (
        <>
          <Title text="Top batches" />
          <div className={s.muted}>By number of Petreans checked in</div>
          {stats.topBatches.length ? (
            stats.topBatches.slice(0, 5).map((b) => (
              <div key={b.year} className={s.row}>
                <span className={s.rowLabel}>Batch {b.year}</span>
                <span className={s.track} aria-hidden>
                  <i className={s.fill} style={{ width: `${(b.n / lead) * 100}%` }} />
                </span>
                <strong className={s.rowCount}>{formatCount(b.n)}</strong>
              </div>
            ))
          ) : (
            <div className={s.next}>Waiting for the first arrivals</div>
          )}
        </>
      );
    }
    case "program":
      return (
        <>
          <span className={s.tag}>Now on stage</span>
          <Title text={slide.program || "Welcome home, Petreans!"} />
          {slide.upNext && (
            <div className={s.next}>
              <b className={s.nextLabel}>Up next</b>
              {slide.upNext}
            </div>
          )}
        </>
      );
    case "announcement":
      return (
        <>
          <span className={s.tag}>From the homecoming committee</span>
          <Title text="Announcement" />
          <div className={s.next}>{slide.notice || "Enjoy the homecoming, Petreans!"}</div>
        </>
      );
    case "raffle": {
      const r = slide.raffle;
      if (!r || !r.winners.length) {
        return (
          <>
            <Title text="Homecoming raffle" />
            <div className={s.next}>Stay for the next draw!</div>
          </>
        );
      }
      return (
        <>
          <span className={s.tag}>Latest raffle · {r.code}</span>
          <Title text={r.prize} />
          <div className={s.awards}>
            {r.winners.map((w, i) => (
              <div key={i} className={s.award}>
                {w.name ?? "Congratulations!"}
                <span className={s.awardSub}>Batch {w.batch}</span>
              </div>
            ))}
          </div>
          {r.sponsor && <div className={s.next}>Sponsored by {r.sponsor}</div>}
        </>
      );
    }
    case "sponsors": {
      const list = slide.sponsors.length ? slide.sponsors : host ? [`${host.label} · Batch ${host.batch}`] : [];
      return (
        <>
          <Title text="With gratitude" />
          <span className={s.tag}>Our homecoming partners</span>
          <div className={s.awards}>
            {list.slice(0, 6).map((name) => (
              <div key={name} className={s.award}>
                {name}
              </div>
            ))}
          </div>
        </>
      );
    }
  }
};

/** Scales the 1280×720 canvas to fit the box (v29 `resizeLive`). */
const useFit = (ref: RefObject<HTMLDivElement | null>) => {
  const [fit, setFit] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setFit(Math.min(el.clientWidth / CANVAS_W, el.clientHeight / CANVAS_H) || 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return fit;
};

/**
 * The audience's slides: brand row, Philippine time, the scene, and the notice bar.
 * The venue screen and the operator's preview both draw through this, so the
 * preview shows exactly what the audience sees.
 */
const LiveSlides = ({ slide, title, host, venue, now, fill, warning, children, label = "Audience display" }: IProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const fit = useFit(boxRef);
  const sceneKey = slide.kind === "scene" ? slide.scene : slide.kind;
  // The holding and paused screens show the venue, never a notice.
  const notice = slide.kind === "scene" && slide.notice ? slide.notice : (venue ?? "");

  // A long title or many winners: shrink the body rather than let it run under the bars.
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.transform = "";
    el.style.marginBlock = "";
    const height = el.offsetHeight;
    if (height > BODY_ROOM) {
      el.style.transform = `scale(${BODY_ROOM / height})`;
      el.style.marginBlock = `${-(height - BODY_ROOM) / 2}px`;
    }
  });

  return (
    <div ref={boxRef} className={fill ? `${s.box} ${s.boxFill}` : s.box} role="region" aria-label={label}>
      <div className={s.canvas} style={{ transform: `scale(${fit}) translate(-50%, -50%)` }}>
        <div className={s.top}>
          <div className={s.brand}>
            <img className={s.seal} src={seal} alt="" />
            <div>
              <span className={s.tag}>SPCT · 2027</span>
              {title}
            </div>
          </div>
          {warning && (
            <p className={s.warning} role="status">
              <span className={s.warningDiamond} aria-hidden />
              <span>
                <b className={s.warningTitle}>{warning.title}</b>
                {warning.detail}
              </span>
            </p>
          )}
          <div className={s.clock}>
            <span className={s.tag}>Philippine time</span>
            <span>{phtClock(now)}</span>
          </div>
        </div>
        {/* Keyed by scene, so each new slide plays its entrance. */}
        <div ref={bodyRef} key={sceneKey} className={s.body}>
          <SceneBody slide={slide} title={title} host={host} />
        </div>
        <div className={s.bottom}>
          {host ? (
            <b className={s.host}>
              {host.label} &nbsp;/&nbsp; {host.batch}
            </b>
          ) : (
            <span />
          )}
          <span className={s.notice}>{notice}</span>
        </div>
      </div>
      {children}
    </div>
  );
};

export default LiveSlides;
