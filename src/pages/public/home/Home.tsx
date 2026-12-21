import { Skeleton } from "antd";
import HomeBatchesProgram from "../../../components/public/home/HomeBatchesProgram";
import HomeCountdown from "../../../components/public/home/HomeCountdown";
import HomeHero from "../../../components/public/home/HomeHero";
import HomeMerch from "../../../components/public/home/HomeMerch";
import HomeNews from "../../../components/public/home/HomeNews";
import HomeNight from "../../../components/public/home/HomeNight";
import HomeRegisterCta from "../../../components/public/home/HomeRegisterCta";
import HomeSponsors from "../../../components/public/home/HomeSponsors";
import { classNames, useHomePage } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/home.css";
import { container } from "../../../styles/public/public.css";

/**
 * The public home page: hero, countdown, batches, program, merchandise, news, sponsors. Staff hide
 * parts in Website content (the homepage entry's `hidden`); a part with nothing published stays out.
 */
const Home = () => {
  const { view, news, isLoading } = useHomePage();

  if (!view || isLoading) {
    return (
      <div className={classNames(container, styles.loading)}>
        {isLoading ? (
          <Skeleton active title paragraph={{ rows: 8 }} />
        ) : (
          <p className={styles.headingNote}>We couldn’t load the homecoming details. Please refresh the page.</p>
        )}
      </div>
    );
  }

  return (
    <>
      <HomeHero view={view} />
      {view.show.countdown && <HomeCountdown view={view} />}
      {(view.show.podium || view.show.program) && <HomeBatchesProgram view={view} />}
      <HomeNight view={view} />
      {view.show.merch && <HomeMerch merch={view.merch} />}
      {view.show.news && <HomeNews news={news} />}
      {view.show.sponsors && <HomeSponsors view={view} />}
      {view.show.invitation && <HomeRegisterCta view={view} />}
    </>
  );
};

export default Home;
