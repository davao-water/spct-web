import { Button, Result } from "antd";
import { isRouteErrorResponse, useRouteError } from "react-router";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { errorWrapper } from "../../styles/error/error.css";
import { colorBgContainer } from "../../styles/common/vars.css";
import { useToken } from "../../App";
import { adminPath, dashboardPath, homePath } from "../../routes/common/main.route";

/** The `*` route (an unknown address) and the router's error boundary. */
const ErrorView = () => {
  const error = useRouteError();
  const { token } = useToken();
  // Staff go back to their dashboard; anyone else to the public home page.
  const isStaff = window.location.pathname.startsWith(adminPath);

  const [status, title, subTitle] = isRouteErrorResponse(error)
    ? ([error.status === 404 ? "404" : "500", `Error ${error.status}`, error.statusText] as const)
    : error instanceof Error
      ? (["500", "Something went wrong", error.message] as const)
      : (["404", "Page not found", "We can't seem to find the page you're looking for."] as const);

  return (
    <div
      className={errorWrapper}
      style={{
        ...assignInlineVars({ [colorBgContainer]: token.colorBgContainer }),
        minHeight: "100vh",
      }}
    >
      <Result
        status={status}
        title={title}
        subTitle={subTitle}
        extra={
          <Button
            type="primary"
            size="large"
            onClick={() => window.location.assign(isStaff ? dashboardPath : homePath)}
          >
            {isStaff ? "Back to the dashboard" : "Back to home"}
          </Button>
        }
      />
    </div>
  );
};

export default ErrorView;
