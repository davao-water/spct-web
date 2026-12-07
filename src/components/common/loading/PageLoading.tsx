import LoadingScreen from "./LoadingScreen";
import { useLoadingScreen } from "../../../hook/common/loading.screen.hook";

type IProps = {
  loading: boolean;
  children?: React.ReactNode;
};

/** The app's start-up splash: shown over the app until it is ready. */
const PageLoading = ({ loading, children }: IProps) => {
  const { visible, hidden, fillMs } = useLoadingScreen(loading);

  return (
    <>
      {!loading && children}
      {visible && <LoadingScreen hidden={hidden} fillMs={fillMs} />}
    </>
  );
};

export default PageLoading;
