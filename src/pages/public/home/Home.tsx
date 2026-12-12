import { Skeleton } from "antd";
import HomeBatchesProgram from "../../../components/public/home/HomeBatchesProgram";
import HomeCountdown from "../../../components/public/home/HomeCountdown";
import HomeHero from "../../../components/public/home/HomeHero";
import HomeNews from "../../../components/public/home/HomeNews";
import HomeNight from "../../../components/public/home/HomeNight";
import HomeRegisterCta from "../../../components/public/home/HomeRegisterCta";
import HomeSponsors from "../../../components/public/home/HomeSponsors";
import { classNames, useHomePage } from "../../../hook/public/home.hook";
import * as styles from "../../../styles/public/home.css";
import { container } from "../../../styles/public/public.css";

/** The public home page before the event: hero, countdown, batches, program, news, sponsors. */
const Home = () => {
  const { view, news, isLoading } = useHomePage();

  if (!view) {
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
      <HomeCountdown view={view} />
      <HomeBatchesProgram view={view} />
      <HomeNight view={view} />
      <HomeNews news={news} />
      <HomeSponsors view={view} />
      <HomeRegisterCta view={view} />
    </>
  );
};

export default Home;
