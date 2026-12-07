import PageLoading from "./components/common/loading/PageLoading";

import { RouterProvider } from "react-router";
import { useViewHook } from "./hook/view/view.hook";

const View = () => {
  const { routes, isResolving } = useViewHook();

  return (
    // The loading screen stays up until /me has said who is signed in.
    <PageLoading loading={isResolving}>
      {routes && <RouterProvider router={routes} />}
    </PageLoading>
  );
};

export default View;
