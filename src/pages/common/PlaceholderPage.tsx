import { Empty } from "antd";
import PageHeader from "../../components/common/page/PageHeader";
import { card } from "../../styles/common/surface.css";

/**
 * Stand-in for a screen that hasn't been built yet. Use
 * `createPlaceholder("Guests")` as a route's Component: it keeps the section's
 * title and tabs, so the shell can be walked end to end before every screen
 * exists.
 */
export const createPlaceholder = (screen: string) => {
  const Placeholder = () => (
    <>
      <PageHeader />
      <div className={card} style={{ padding: 48 }}>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`The ${screen} screen hasn't been built yet.`}
        />
      </div>
    </>
  );

  Placeholder.displayName = `Placeholder(${screen})`;
  return Placeholder;
};
