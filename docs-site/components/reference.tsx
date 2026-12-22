import reference from '@/lib/reference.json';

interface Argument {
  name: string;
  value: string;
  default: string;
  description: string;
}

interface Command {
  name: string;
  usage: string;
  about: string;
  arguments: Argument[];
}

const commands: Command[] = reference.commands;

/**
 * One command's usage line and argument table. The rows come from
 * `lib/reference.json`, which `sheepit _reference` prints from the CLI's own
 * parser. The prose around it is written by hand.
 */
export function Command({ name }: { name: string }) {
  const command = commands.find((candidate) => candidate.name === name);
  if (!command) throw new Error(`reference.json has no command "${name}". Write it again with: sheepit _reference`);

  return (
    <>
      <pre className="overflow-x-auto rounded-lg border bg-fd-card p-4 text-sm not-prose">
        <code>{command.usage}</code>
      </pre>
      {command.arguments.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Argument</th>
              <th>Description</th>
              <th>Default</th>
            </tr>
          </thead>
          <tbody>
            {command.arguments.map((argument) => (
              <tr key={argument.name}>
                <td className="whitespace-nowrap">
                  <code>{[argument.name, argument.value].filter(Boolean).join(' ')}</code>
                </td>
                <td>{argument.description}</td>
                <td>{argument.default && <code>{argument.default}</code>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
