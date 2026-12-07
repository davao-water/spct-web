/**
 * The employee's photo from the HR 201 service. The employee id and API key go
 * in the path as base64 JSON. Undefined without an id, or when the service URL
 * isn't configured for this build — the avatar then falls back to initials
 * instead of requesting "undefined/api/…".
 */
export const getEmployeeImageSRCByEmpID = (empId: string | undefined) => {
  if (!empId || !import.meta.env.VITE_EMPLOYEE_IMAGE_API_URL) return undefined;
  const payload = btoa(
    JSON.stringify({
      employeeId: empId,
      apiKey: import.meta.env.VITE_EMPLOYEE_IMAGE_API_KEY,
    }),
  );
  return `${import.meta.env.VITE_EMPLOYEE_IMAGE_API_URL}/api/dcwd_hr_201/employee_image/${payload}`;
};
