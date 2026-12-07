import PageLoading from "./components/common/loading/PageLoading";

import { RouterProvider } from "react-router";
import { useViewHook } from "./hook/view/view.hook";

const View = () => {
  const { routes, isResolving, showSplash } = useViewHook();

  if (!showSplash) return routes && <RouterProvider router={routes} />;

  return (
    // The loading screen stays up until /me has said who is signed in.
    <PageLoading loading={isResolving}>
      {routes && <RouterProvider router={routes} />}
    </PageLoading>
  );
};

export default View;
