import { Notice } from "@/components/workspace/workspace-gate";

export default function NotFound() {
  return (
    <Notice title="This page isn't available">
      <p>Check the web address, or ask the business for its booking link.</p>
    </Notice>
  );
}
