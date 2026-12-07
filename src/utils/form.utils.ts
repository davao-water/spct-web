import type { FormInstance } from "antd";

/**
 * `validateFields` without the rejection: when a field is wrong the form
 * already shows why, so callers just stop. Returns null in that case.
 */
export const validated = async <T>(form: FormInstance<T>): Promise<T | null> => {
  try {
    return await form.validateFields();
  } catch {
    return null;
  }
};
