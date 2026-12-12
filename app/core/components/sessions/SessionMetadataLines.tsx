interface Props {
  context: (string | null | undefined)[];
  details: (string | null | undefined)[];
}

export function SessionMetadataLines({ context, details }: Props) {
  return <>{[context, details].map((fields, index) => {
    const text = fields.filter(value => value?.trim()).join(' · ');
    return text ? <p key={index} className="mt-0.5 text-sm text-gray-500">{text}</p> : null;
  })}</>;
}
