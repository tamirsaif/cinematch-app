"use client";

import { FavoritesPicker } from "./FavoritesPicker";
import { saveFavoriteMoviesAction, saveFavoritePeopleAction, type PickerItem } from "./actions";

export function Favorites({
  movies,
  directors,
  actors,
}: {
  movies: PickerItem[];
  directors: PickerItem[];
  actors: PickerItem[];
}) {
  return (
    <div className="space-y-6">
      <FavoritesPicker
        kind="movie"
        title="Favourite films"
        initial={movies}
        onSave={saveFavoriteMoviesAction}
      />
      <FavoritesPicker
        kind="person"
        title="Favourite directors"
        initial={directors}
        onSave={(ids) => saveFavoritePeopleAction("DIRECTOR", ids)}
      />
      <FavoritesPicker
        kind="person"
        title="Favourite actors"
        initial={actors}
        onSave={(ids) => saveFavoritePeopleAction("ACTOR", ids)}
      />
    </div>
  );
}
