import { getCatalog } from "@/lib/content/load";
import { OS } from "@/os/shell/OS";
import { APPS } from "@/os/registry";

/**
 * The only route. Server-renders the first boot frame plus a plain index for
 * visitors without JavaScript; the operating system hydrates as one client island.
 */
export default function Page() {
  const catalog = getCatalog();
  return (
    <>
      <OS catalog={catalog} />
      <noscript>
        <div style={{ position: "fixed", inset: 0, overflow: "auto", background: "#0b0b0c", color: "#e9e7e2", padding: 32, zIndex: 3000, fontSize: 14 }}>
          <h1>Creative OS</h1>
          <p>This computer needs JavaScript to start. Its applications:</p>
          <ul>
            {APPS.filter((a) => a.desktop).map((a) => (
              <li key={a.id}>
                {a.name}: {a.description}
              </li>
            ))}
          </ul>
        </div>
      </noscript>
    </>
  );
}
