import { useEffect } from "react";
import type { FormInstance } from "antd";

/**
 * Put inside a dialog's body, beside its Form. A dialog's form instance outlives the body, and antd
 * keeps the last record's values in it; resetting when the body mounts starts from this record's
 * `initialValues` instead.
 */
const FormReset = ({ form }: { form: FormInstance }) => {
  useEffect(() => {
    form.resetFields();
  }, [form]);
  return null;
};

export default FormReset;
