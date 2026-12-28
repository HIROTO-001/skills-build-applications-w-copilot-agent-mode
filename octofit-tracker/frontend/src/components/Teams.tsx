import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = {
  name: string;
  members?: Array<string | { name?: string }>;
};

type TeamsResponse = {
  teams: Team[];
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<TeamsResponse>('/api/teams')
      .then((data) => setTeams(data.teams))
      .catch(() => setError('Unable to load teams.'));
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Teams</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : teams === null ? (
          <p role="status">Loading teams...</p>
        ) : teams.length === 0 ? (
          <p>No teams found.</p>
        ) : (
          <ul>
            {teams.map((team, index) => (
              <li key={`${team.name}-${index}`}>
                {team.name}
                {team.members?.length ? (
                  <span> - {team.members.map((member) =>
                    typeof member === 'string' ? member : member.name ?? 'Member'
                  ).join(', ')}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
