export interface LeaguePlayer {
  first_name: string;
  last_name: string;
  role: string;
  shirt_number: number;
  expression: 'confident' | 'fierce' | 'grin' | 'calm' | 'swagger';
  hair_style: number;
  skin_colour: string;
  hair_colour: string;
  eye_colour: string;
}
export interface LeagueTeam {
  code: string;
  name: string;
  short_name: string;
  primary_colour: string;
  dark_colour: string;
  accent_colour: string;
  second_colour: string;
  trim_colour: string;
  sleeve_colour: string;
  collar_colour: string;
  ink_colour: string;
  crest_path: string;
  players: LeaguePlayer[];
  sizes: { id: string; size: string; stock: number; price_paise: number }[];
}
