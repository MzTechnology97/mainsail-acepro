<template>
    <v-dialog v-model="showDialog" max-width="1180" scrollable :fullscreen="isMobile">
        <v-card class="ace-lib">
            <v-card-title class="ace-lib-title">
                <v-btn v-if="editing" icon class="mr-1" aria-label="Torna alla libreria" @click="editing = false">
                    <v-icon>{{ mdiArrowLeft }}</v-icon>
                </v-btn>
                <v-icon v-else class="mr-2">{{ mdiDatabase }}</v-icon>
                <div class="ace-lib-heading">
                    <div>{{ editing ? editorTitle : 'Libreria filamenti' }}</div>
                    <div class="ace-lib-subtitle">
                        <template v-if="!editing">
                            {{ customCount }} personalizzati · {{ systemCount }} profili di sistema
                        </template>
                        <template v-else>
                            {{ editingExisting ? `Modifica di ${form.id}` : 'Nuovo profilo personalizzato' }}
                        </template>
                    </div>
                </div>
                <v-spacer />
                <v-btn icon aria-label="Chiudi" @click="close">
                    <v-icon>{{ mdiClose }}</v-icon>
                </v-btn>
            </v-card-title>
            <v-divider />

            <!-- Library ------------------------------------------------------------------------------- -->
            <template v-if="!editing">
                <v-card-text class="ace-lib-body">
                    <v-alert v-if="!klipperReadyForGui" dense text type="warning" class="mb-3">
                        Klipper non è pronto: i profili si possono consultare ma non modificare.
                    </v-alert>
                    <v-alert v-if="library && library.error" dense text type="error" class="mb-3">
                        Il file della libreria {{ libraryFile }} è danneggiato, quindi le modifiche non vengono salvate:
                        {{ library.error }}. Correggi o sostituisci il file, poi ricaricalo.
                    </v-alert>
                    <v-alert v-if="legacyCount" dense text type="info" class="mb-3">
                        <div class="d-flex align-center flex-wrap ace-lib-migrate">
                            <span class="mr-2">
                                La vecchia libreria di Mainsail contiene {{ legacyCount }}
                                {{ legacyCount === 1 ? 'profilo' : 'profili' }}: importali in quella della stampante
                                (ricevono nuovi ID U0001, U0002…; il preset slicer non viene importato).
                            </span>
                            <v-spacer />
                            <v-btn small text @click="dismissMigration">Ignora</v-btn>
                            <v-btn small color="primary" :disabled="readOnly" @click="migrate">
                                Importa {{ legacyCount }} {{ legacyCount === 1 ? 'profilo' : 'profili' }} dalla vecchia
                                libreria di Mainsail
                            </v-btn>
                        </div>
                    </v-alert>

                    <div class="ace-lib-toolbar">
                        <v-text-field
                            v-model.trim="search"
                            dense
                            outlined
                            clearable
                            hide-details
                            :prepend-inner-icon="mdiMagnify"
                            label="Cerca nome, marca, materiale, ID o codice RFID"
                            class="ace-lib-search" />
                        <v-select
                            v-model="brandFilter"
                            :items="brandFilterOptions"
                            dense
                            outlined
                            clearable
                            hide-details
                            label="Marca"
                            class="ace-lib-filter" />
                        <v-select
                            v-model="materialFilter"
                            :items="materialFilterOptions"
                            dense
                            outlined
                            clearable
                            hide-details
                            label="Materiale"
                            class="ace-lib-filter" />
                    </div>

                    <div class="ace-lib-scopes">
                        <v-chip-group v-model="scope" mandatory active-class="primary--text">
                            <v-chip v-for="item in scopeItems" :key="item.value" :value="item.value" small outlined>
                                {{ item.text }}
                                <span class="ace-lib-count">{{ item.count }}</span>
                            </v-chip>
                        </v-chip-group>
                        <v-spacer />
                        <span class="ace-lib-shown">{{ filteredFilaments.length }} mostrati</span>
                    </div>

                    <div v-if="filteredFilaments.length" class="ace-lib-grid">
                        <ace-filament-card
                            v-for="filament in filteredFilaments"
                            :key="filament.id"
                            :filament="filament"
                            :badges="cardBadges(filament)"
                            :accent="!isSystem(filament)">
                            <template #actions>
                                <v-menu left offset-y>
                                    <template #activator="{ on, attrs }">
                                        <v-btn
                                            icon
                                            small
                                            class="ace-lib-more"
                                            :aria-label="`Azioni per ${filament.name || filament.id}`"
                                            v-bind="attrs"
                                            v-on="on">
                                            <v-icon small>{{ mdiDotsVertical }}</v-icon>
                                        </v-btn>
                                    </template>
                                    <v-list dense>
                                        <v-list-item :disabled="readOnly" @click="duplicate(filament)">
                                            <v-list-item-icon>
                                                <v-icon small>{{ mdiContentCopy }}</v-icon>
                                            </v-list-item-icon>
                                            <v-list-item-title>
                                                {{ isSystem(filament) ? 'Crea personalizzato da questo' : 'Duplica' }}
                                            </v-list-item-title>
                                        </v-list-item>
                                        <v-list-item :disabled="readOnly" @click="editOrca(filament)">
                                            <v-list-item-icon>
                                                <v-icon small>{{ mdiPrinter3dNozzleOutline }}</v-icon>
                                            </v-list-item-icon>
                                            <v-list-item-title>Preset OrcaSlicer…</v-list-item-title>
                                        </v-list-item>
                                        <v-list-item
                                            v-if="!isSystem(filament)"
                                            :disabled="readOnly"
                                            @click="edit(filament)">
                                            <v-list-item-icon>
                                                <v-icon small>{{ mdiPencil }}</v-icon>
                                            </v-list-item-icon>
                                            <v-list-item-title>Modifica</v-list-item-title>
                                        </v-list-item>
                                        <v-list-item
                                            v-if="!isSystem(filament)"
                                            :disabled="readOnly"
                                            @click="askDelete(filament)">
                                            <v-list-item-icon>
                                                <v-icon small color="error">{{ mdiDelete }}</v-icon>
                                            </v-list-item-icon>
                                            <v-list-item-title class="error--text">Elimina</v-list-item-title>
                                        </v-list-item>
                                    </v-list>
                                </v-menu>
                            </template>
                            <template #foot>
                                <v-menu v-if="assignTargets.length" top offset-y>
                                    <template #activator="{ on, attrs }">
                                        <v-btn
                                            x-small
                                            text
                                            color="primary"
                                            :disabled="!klipperReadyForGui"
                                            v-bind="attrs"
                                            v-on="on">
                                            <v-icon left x-small>{{ mdiTrayArrowDown }}</v-icon>
                                            Usa nello slot
                                        </v-btn>
                                    </template>
                                    <v-list dense>
                                        <v-subheader>Assegna {{ filament.name || filament.id }} a</v-subheader>
                                        <v-list-item
                                            v-for="target in assignTargets"
                                            :key="target.tool"
                                            @click="assign(filament, target.tool)">
                                            <v-list-item-icon>
                                                <span class="ace-lib-dot" :style="{ backgroundColor: target.color }" />
                                            </v-list-item-icon>
                                            <v-list-item-content>
                                                <v-list-item-title>{{ target.label }}</v-list-item-title>
                                                <v-list-item-subtitle>{{ target.current }}</v-list-item-subtitle>
                                            </v-list-item-content>
                                        </v-list-item>
                                    </v-list>
                                </v-menu>
                            </template>
                        </ace-filament-card>
                    </div>

                    <div v-else class="ace-lib-empty">
                        <v-icon x-large class="mb-2">{{ mdiDatabaseSearch }}</v-icon>
                        <div class="mb-3">
                            {{ aceLibrary.length ? 'Nessun profilo corrisponde ai filtri.' : emptyLibraryText }}
                        </div>
                        <v-btn v-if="aceLibrary.length" small outlined @click="clearFilters">Azzera filtri</v-btn>
                    </div>
                </v-card-text>
                <v-divider />
                <v-card-actions class="ace-lib-actions">
                    <span class="ace-lib-hint">
                        <v-icon x-small class="mr-1">{{ mdiInformationOutline }}</v-icon>
                        I profili di sistema sono in sola lettura.
                        <template v-if="libraryFile">
                            I profili personalizzati sono salvati in
                            <code :title="library ? library.path : ''">{{ libraryFile }}</code>
                            sulla stampante.
                        </template>
                    </span>
                    <v-spacer />
                    <v-btn
                        icon
                        title="Ricarica il file della libreria"
                        aria-label="Ricarica il file della libreria"
                        :disabled="!klipperReadyForGui"
                        @click="reloadLibrary">
                        <v-icon>{{ mdiRefresh }}</v-icon>
                    </v-btn>
                    <v-btn text class="mr-1" @click="openOrcaPresets">
                        <v-icon left>{{ mdiPrinter3dNozzleOutline }}</v-icon>
                        Preset Orca
                    </v-btn>
                    <v-btn text class="mr-1" @click="openBrands">
                        <v-icon left>{{ mdiTagMultipleOutline }}</v-icon>
                        Marche
                    </v-btn>
                    <v-btn color="primary" :disabled="readOnly" @click="createNew">
                        <v-icon left>{{ mdiPlus }}</v-icon>
                        Nuovo filamento
                    </v-btn>
                </v-card-actions>
            </template>

            <!-- Editor -------------------------------------------------------------------------------- -->
            <template v-else>
                <v-card-text class="ace-lib-body">
                    <v-form ref="form" v-model="formValid" @submit.prevent="save">
                        <div class="ace-editor">
                            <div class="ace-editor-form">
                                <section v-if="!editingExisting" class="ace-editor-section">
                                    <h3>Parti da</h3>
                                    <v-autocomplete
                                        v-model="presetId"
                                        :items="presetItems"
                                        item-text="text"
                                        item-value="value"
                                        clearable
                                        dense
                                        outlined
                                        hide-details
                                        label="Copia i valori da un profilo simile (facoltativo)"
                                        @change="applyPreset">
                                        <template #item="{ item }">
                                            <span class="ace-lib-dot mr-3" :style="{ backgroundColor: item.color }" />
                                            <v-list-item-content>
                                                <v-list-item-title>{{ item.name }}</v-list-item-title>
                                                <v-list-item-subtitle>{{ item.detail }}</v-list-item-subtitle>
                                            </v-list-item-content>
                                        </template>
                                    </v-autocomplete>
                                </section>

                                <section class="ace-editor-section">
                                    <h3>Identità</h3>
                                    <div class="ace-editor-grid">
                                        <v-combobox
                                            v-model="form.brand"
                                            :items="brandOptions"
                                            dense
                                            outlined
                                            label="Marca"
                                            hint="Scegli una marca o scrivine una nuova"
                                            :rules="[rules.maxLength(64)]"
                                            @update:search-input="onBrandTyped">
                                            <template #append-outer>
                                                <v-btn
                                                    icon
                                                    small
                                                    class="ace-editor-brands-btn"
                                                    title="Gestisci marche"
                                                    aria-label="Gestisci marche"
                                                    @click="openBrands">
                                                    <v-icon small>{{ mdiTagMultipleOutline }}</v-icon>
                                                </v-btn>
                                            </template>
                                        </v-combobox>
                                        <v-combobox
                                            v-model="form.material"
                                            :items="materialOptions"
                                            dense
                                            outlined
                                            label="Materiale *"
                                            :rules="[rules.required, rules.maxLength(32)]"
                                            @update:search-input="onMaterialTyped" />
                                        <v-text-field
                                            v-model.trim="form.name"
                                            dense
                                            outlined
                                            label="Nome"
                                            hint="Es. PLA Matte Avorio"
                                            class="ace-editor-wide"
                                            :rules="[rules.maxLength(128)]" />
                                        <v-text-field
                                            v-model="form.id"
                                            dense
                                            outlined
                                            label="ID *"
                                            :disabled="editingExisting"
                                            hint="Identificativo del profilo, non modificabile dopo la creazione"
                                            persistent-hint
                                            :rules="[rules.required, rules.idFormat, rules.uniqueId]"
                                            @input="form.id = String($event || '').toUpperCase()">
                                            <template v-if="!editingExisting" #append>
                                                <v-btn
                                                    icon
                                                    small
                                                    title="Genera un ID libero"
                                                    aria-label="Genera un ID libero"
                                                    @click="form.id = suggestId()">
                                                    <v-icon small>{{ mdiAutorenew }}</v-icon>
                                                </v-btn>
                                            </template>
                                        </v-text-field>
                                    </div>
                                </section>

                                <section class="ace-editor-section">
                                    <h3>OrcaSlicer</h3>
                                    <ace-orca-preset-field
                                        v-model="form.orca_filament_id"
                                        :presets="orcaPresets"
                                        :material="form.material"
                                        :default-id="formOrcaDefault"
                                        :disabled="readOnly" />
                                </section>

                                <section class="ace-editor-section">
                                    <h3>Temperature</h3>
                                    <div class="ace-editor-temps">
                                        <v-range-slider
                                            v-model="tempRange"
                                            :min="150"
                                            :max="350"
                                            :step="5"
                                            hide-details
                                            thumb-label
                                            label="Intervallo ugello"
                                            class="ace-editor-wide" />
                                        <v-text-field
                                            v-model.number="form.min_temp"
                                            dense
                                            outlined
                                            type="number"
                                            label="Minima °C"
                                            :rules="[rules.temp(0, 500), rules.rangeOrder]" />
                                        <v-text-field
                                            v-model.number="form.target_temp"
                                            dense
                                            outlined
                                            type="number"
                                            label="Stampa °C *"
                                            :rules="[rules.required, rules.temp(170, 350), rules.targetInRange]" />
                                        <v-text-field
                                            v-model.number="form.max_temp"
                                            dense
                                            outlined
                                            type="number"
                                            label="Massima °C"
                                            :rules="[rules.temp(0, 500), rules.rangeOrder]" />
                                        <v-text-field
                                            v-model.number="form.bed_temp"
                                            dense
                                            outlined
                                            type="number"
                                            label="Piano °C"
                                            :rules="[rules.temp(0, 150)]" />
                                    </div>
                                </section>

                                <section class="ace-editor-section">
                                    <h3>Pressure advance e flusso massimo</h3>
                                    <div class="ace-editor-grid">
                                        <v-text-field
                                            v-model.number="form.pressure_advance"
                                            dense
                                            outlined
                                            type="number"
                                            step="0.001"
                                            label="Pressure advance"
                                            :rules="[rules.pressureAdvance]" />
                                        <v-text-field
                                            v-model.number="form.max_flow"
                                            dense
                                            outlined
                                            type="number"
                                            step="0.5"
                                            label="Flusso max (mm³/s)"
                                            hint="OrcaSlicer: velocità volumetrica massima"
                                            persistent-hint
                                            :rules="[rules.maxFlow]" />
                                        <v-text-field
                                            v-model.number="form.nominal_length_m"
                                            dense
                                            outlined
                                            type="number"
                                            step="1"
                                            label="Lunghezza nominale (m)"
                                            hint="Filamento su una bobina nuova"
                                            persistent-hint
                                            :rules="[rules.nominalLength]" />
                                        <v-text-field
                                            v-model.number="form.nominal_weight_g"
                                            dense
                                            outlined
                                            type="number"
                                            step="50"
                                            label="Peso netto (g)"
                                            hint="Senza lunghezza: metri dal peso e dalla densità del materiale (vuoto = 1 kg)"
                                            persistent-hint
                                            :rules="[rules.nominalWeight]" />
                                    </div>
                                </section>

                                <section class="ace-editor-section">
                                    <ace-color-picker v-model="form.color" label="Colore predefinito" />
                                </section>

                                <v-expansion-panels v-model="advancedPanel" flat class="ace-editor-advanced">
                                    <v-expansion-panel>
                                        <v-expansion-panel-header>
                                            Avanzate: codici RFID, alias, Spoolman
                                        </v-expansion-panel-header>
                                        <v-expansion-panel-content>
                                            <v-combobox
                                                v-model="form.rfid_codes"
                                                dense
                                                outlined
                                                multiple
                                                small-chips
                                                deletable-chips
                                                label="Codici RFID (SKU del tag)"
                                                hint="Premi Invio dopo ogni codice. Una serie come A00 vale per ogni tag A00-xx"
                                                persistent-hint
                                                class="mb-3" />
                                            <v-combobox
                                                v-model="form.aliases"
                                                dense
                                                outlined
                                                multiple
                                                small-chips
                                                deletable-chips
                                                label="Alias"
                                                hint="Altri codici con cui riconoscere questo profilo"
                                                persistent-hint
                                                class="mb-3" />
                                            <v-text-field
                                                v-model.number="form.spoolman_id"
                                                dense
                                                outlined
                                                type="number"
                                                label="ID Spoolman" />
                                        </v-expansion-panel-content>
                                    </v-expansion-panel>
                                </v-expansion-panels>
                            </div>

                            <aside class="ace-editor-preview">
                                <div class="ace-editor-preview-label">Anteprima</div>
                                <ace-filament-card
                                    :filament="previewFilament"
                                    :badges="previewBadges"
                                    accent
                                    placeholder="Filamento senza nome" />
                                <p class="ace-editor-preview-note">
                                    Salvato nella libreria filamenti della stampante e disponibile per ogni slot, per la
                                    mappatura automatica all'avvio della stampa e per i tag RFID con gli stessi codici.
                                </p>
                            </aside>
                        </div>
                    </v-form>
                </v-card-text>
                <v-divider />
                <v-card-actions>
                    <v-btn text @click="editing = false">Indietro</v-btn>
                    <v-spacer />
                    <v-btn color="primary" :disabled="readOnly || !valid" @click="save">
                        <v-icon left>{{ editingExisting ? mdiContentSave : mdiPlus }}</v-icon>
                        {{ editingExisting ? 'Salva' : 'Crea filamento' }}
                    </v-btn>
                </v-card-actions>
            </template>
        </v-card>

        <v-dialog v-model="orcaDialog" max-width="520">
            <v-card v-if="orcaEditing">
                <v-card-title>Preset OrcaSlicer di {{ orcaEditing.name || orcaEditing.id }}</v-card-title>
                <v-card-text>
                    <p class="ace-orca-note">
                        Il preset che OrcaSlicer seleziona per questo filamento. Non cambia il profilo, il suo nome o i
                        suoi codici RFID{{
                            isSystem(orcaEditing) ? ', e il profilo di sistema resta in sola lettura' : ''
                        }}.
                    </p>
                    <ace-orca-preset-field
                        v-model="orcaValue"
                        :presets="orcaPresets"
                        :material="orcaEditing.material"
                        :default-id="orcaEditing.orca_filament_id_default || ''"
                        :disabled="readOnly" />
                </v-card-text>
                <v-card-actions>
                    <v-btn
                        v-if="orcaEditing.orca_filament_id_custom"
                        text
                        :disabled="readOnly"
                        @click="orcaValue = orcaEditing.orca_filament_id_default || ''">
                        Predefinito
                    </v-btn>
                    <v-spacer />
                    <v-btn text @click="orcaDialog = false">Annulla</v-btn>
                    <v-btn color="primary" :disabled="readOnly || !orcaValid" @click="saveOrca">Salva</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>

        <v-dialog v-model="confirmDelete" max-width="420">
            <v-card v-if="deleting">
                <v-card-title>Eliminare {{ deleting.name || deleting.id }}?</v-card-title>
                <v-card-text>
                    Il profilo personalizzato
                    <code>{{ deleting.id }}</code>
                    verrà rimosso dalla libreria.
                    <template v-if="usage(deleting.id).length">
                        È assegnato a {{ usage(deleting.id).join(', ') }}.
                    </template>
                </v-card-text>
                <v-card-actions>
                    <v-spacer />
                    <v-btn text @click="confirmDelete = false">Annulla</v-btn>
                    <v-btn color="error" @click="remove">Elimina</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>

        <v-dialog v-model="brandsDialog" max-width="560" scrollable :fullscreen="isMobile">
            <v-card class="ace-brands">
                <v-card-title class="ace-lib-title">
                    <v-icon class="mr-2">{{ mdiTagMultipleOutline }}</v-icon>
                    <div class="ace-lib-heading">
                        <div>Marche</div>
                        <div class="ace-lib-subtitle">
                            {{ brandRows.length }} marche · {{ customBrands.length }} aggiunte da te
                        </div>
                    </div>
                    <v-spacer />
                    <v-btn icon aria-label="Chiudi marche" @click="brandsDialog = false">
                        <v-icon>{{ mdiClose }}</v-icon>
                    </v-btn>
                </v-card-title>
                <v-divider />
                <v-card-text class="ace-brands-body">
                    <form class="ace-brands-add" @submit.prevent="addBrand">
                        <v-text-field
                            v-model="newBrand"
                            dense
                            outlined
                            hide-details="auto"
                            label="Nuova marca"
                            :error-messages="newBrandError" />
                        <v-btn color="primary" type="submit" :disabled="!newBrandValid">
                            <v-icon left>{{ mdiPlus }}</v-icon>
                            Aggiungi
                        </v-btn>
                    </form>

                    <div class="ace-brands-list">
                        <div
                            v-for="item in brandRows"
                            :key="item.key"
                            class="ace-brands-row"
                            :class="{ 'ace-brands-row--custom': item.saved }">
                            <v-icon small class="ace-brands-icon">
                                {{ item.systemCount ? mdiLockOutline : mdiTagOutline }}
                            </v-icon>
                            <div class="ace-brands-text">
                                <div class="ace-brands-name">{{ item.name }}</div>
                                <div class="ace-brands-meta">{{ item.meta }}</div>
                            </div>
                            <v-btn v-if="item.customCount" x-small text @click="showBrandProfiles(item.name)">
                                Mostra profili
                            </v-btn>
                            <v-btn
                                icon
                                small
                                :disabled="!item.deletable"
                                :aria-label="`Elimina la marca ${item.name}`"
                                @click="deleteBrand(item.name)">
                                <v-icon small :color="item.deletable ? 'error' : undefined">{{ mdiDelete }}</v-icon>
                            </v-btn>
                        </div>
                    </div>
                </v-card-text>
                <v-divider />
                <v-card-actions>
                    <span class="ace-brands-note">
                        <v-icon x-small class="mr-1">{{ mdiInformationOutline }}</v-icon>
                        Le marche aggiunte sono salvate nelle impostazioni di Mainsail sulla stampante. Eliminando una
                        marca usata da profili personalizzati, questi passano a un'altra marca (o a nessuna); le marche
                        del catalogo di sistema sono bloccate.
                    </span>
                </v-card-actions>
            </v-card>
        </v-dialog>

        <v-dialog v-model="orcaPresetsDialog" max-width="620" scrollable :fullscreen="isMobile">
            <v-card class="ace-brands">
                <v-card-title class="ace-lib-title">
                    <v-icon class="mr-2">{{ mdiPrinter3dNozzleOutline }}</v-icon>
                    <div class="ace-lib-heading">
                        <div>I miei preset OrcaSlicer</div>
                        <div class="ace-lib-subtitle">{{ customOrcaPresets.length }} salvati</div>
                    </div>
                    <v-spacer />
                    <v-btn icon aria-label="Chiudi preset OrcaSlicer" @click="orcaPresetsDialog = false">
                        <v-icon>{{ mdiClose }}</v-icon>
                    </v-btn>
                </v-card-title>
                <v-divider />
                <v-card-text class="ace-brands-body">
                    <form class="ace-orca-user-form" @submit.prevent="saveOrcaPreset">
                        <v-text-field
                            v-model.trim="orcaPresetForm.id"
                            dense
                            outlined
                            hide-details="auto"
                            label="filament_id di OrcaSlicer"
                            placeholder="UMAlq1Ny"
                            :error-messages="orcaPresetIdError" />
                        <v-text-field
                            v-model.trim="orcaPresetForm.name"
                            dense
                            outlined
                            hide-details="auto"
                            label="Nome del preset"
                            placeholder="3DJAKE Easy Matte PETG" />
                        <v-combobox
                            v-model="orcaPresetForm.type"
                            :items="materialOptions"
                            dense
                            outlined
                            hide-details
                            label="Materiale" />
                        <v-combobox
                            v-model="orcaPresetForm.vendor"
                            :items="brandOptions"
                            dense
                            outlined
                            hide-details
                            label="Marca" />
                        <div class="ace-orca-user-actions">
                            <v-btn v-if="orcaPresetEditing" text @click="resetOrcaPresetForm">Annulla</v-btn>
                            <v-btn color="primary" type="submit" :disabled="!orcaPresetFormValid">
                                <v-icon left>{{ orcaPresetEditing ? mdiContentSave : mdiPlus }}</v-icon>
                                {{ orcaPresetEditing ? 'Salva' : 'Aggiungi' }}
                            </v-btn>
                        </div>
                    </form>

                    <div class="ace-brands-list">
                        <div
                            v-for="preset in customOrcaPresets"
                            :key="preset.id"
                            class="ace-brands-row ace-brands-row--custom">
                            <v-icon small class="ace-brands-icon">{{ mdiPrinter3dNozzleOutline }}</v-icon>
                            <div class="ace-brands-text">
                                <div class="ace-brands-name">{{ preset.name }}</div>
                                <div class="ace-brands-meta">{{ orcaPresetMeta(preset) }}</div>
                            </div>
                            <v-btn
                                icon
                                small
                                :aria-label="`Modifica il preset ${preset.name}`"
                                @click="editOrcaPreset(preset)">
                                <v-icon small>{{ mdiPencil }}</v-icon>
                            </v-btn>
                            <v-btn
                                icon
                                small
                                :aria-label="`Elimina il preset ${preset.name}`"
                                @click="deleteOrcaPreset(preset)">
                                <v-icon small color="error">{{ mdiDelete }}</v-icon>
                            </v-btn>
                        </div>
                        <p v-if="!customOrcaPresets.length" class="ace-brands-note">
                            Ancora nessun preset. In OrcaSlicer il filament_id si trova nel JSON del preset (lo mostra
                            anche Filament ID Fixer).
                        </p>
                    </div>
                </v-card-text>
                <v-divider />
                <v-card-actions>
                    <span class="ace-brands-note">
                        <v-icon x-small class="mr-1">{{ mdiInformationOutline }}</v-icon>
                        Salvati nelle impostazioni di Mainsail sulla stampante. Compaiono per nome in ogni selettore di
                        preset OrcaSlicer: sceglili lì per collegarli a un filamento. Eliminare un preset qui non
                        scollega i filamenti che lo usano.
                    </span>
                </v-card-actions>
            </v-card>
        </v-dialog>

        <v-dialog v-model="confirmBrandDelete" max-width="480">
            <v-card v-if="brandDeleting" class="ace-brands-confirm">
                <v-card-title>Eliminare la marca {{ brandDeleting.name }}?</v-card-title>
                <v-card-text>
                    <p>
                        {{ brandDeletingProfiles.length }}
                        {{
                            brandDeletingProfiles.length === 1
                                ? 'profilo personalizzato usa'
                                : 'profili personalizzati usano'
                        }}
                        questa marca. Scegli la marca a cui spostarli: temperature, colore e ogni altro valore restano
                        invariati.
                    </p>
                    <div class="ace-brands-profiles">
                        <span v-for="filament in brandDeletingProfiles" :key="filament.id" class="ace-brands-profile">
                            <span class="ace-lib-dot" :style="{ backgroundColor: color(filament.color) }" />
                            {{ filament.name || filament.id }}
                        </span>
                    </div>
                    <v-combobox
                        v-model="brandMoveTo"
                        :items="brandMoveOptions"
                        dense
                        outlined
                        clearable
                        persistent-hint
                        label="Sposta i profili a"
                        hint="Lascia vuoto per nessuna marca, o scrivi un nuovo nome per rinominare la marca"
                        class="mt-4"
                        @update:search-input="onBrandMoveTyped" />
                </v-card-text>
                <v-card-actions>
                    <v-spacer />
                    <v-btn text @click="confirmBrandDelete = false">Annulla</v-btn>
                    <v-btn color="error" :disabled="readOnly" @click="removeBrand">Elimina marca</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </v-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import AceMixin from '@/components/mixins/ace'
import AceColorPicker from '@/components/ace/AceColorPicker.vue'
import AceFilamentCard, { AceFilamentCardBadge } from '@/components/ace/AceFilamentCard.vue'
import AceOrcaPresetField from '@/components/ace/AceOrcaPresetField.vue'
import { AceFilament, AceFilamentLibrary, AceLegacyFilament, AceOrcaPreset } from '@/types/ace'
import {
    ACE_MATERIALS,
    aceFilamentDeleteCommand,
    aceFilamentIdValid,
    aceFilamentSetCommand,
    aceFilamentSource,
    aceIsSystem,
    aceMigrationCommands,
    aceNormalizeFilamentId,
    aceSlotAssignCommand,
    aceSuggestFilamentId,
    aceValidNumber,
} from '@/plugins/aceHelpers'
import {
    aceOrcaBadge,
    aceOrcaCommand,
    aceOrcaIdValid,
    aceOrcaPresetsWithUser,
    aceOrcaUserPresets,
} from '@/plugins/aceOrca'
import {
    mdiArrowLeft,
    mdiAutorenew,
    mdiClose,
    mdiContentCopy,
    mdiContentSave,
    mdiDatabase,
    mdiDatabaseSearch,
    mdiDelete,
    mdiDotsVertical,
    mdiInformationOutline,
    mdiLockOutline,
    mdiMagnify,
    mdiPencil,
    mdiPlus,
    mdiPrinter3dNozzleOutline,
    mdiRefresh,
    mdiTagMultipleOutline,
    mdiTagOutline,
    mdiTrayArrowDown,
} from '@mdi/js'

interface FilamentForm {
    id: string
    material: string
    color: string
    brand: string
    name: string
    target_temp: number
    min_temp: number | null
    max_temp: number | null
    bed_temp: number | null
    pressure_advance: number | null
    max_flow: number | null
    nominal_length_m: number | null
    nominal_weight_g: number | null
    rfid_codes: string[]
    aliases: string[]
    spoolman_id: number | null
    /** OrcaSlicer preset ID; '' = the default. */
    orca_filament_id: string
}

interface BrandRow {
    key: string
    name: string
    systemCount: number
    customCount: number
    saved: boolean
    deletable: boolean
    meta: string
}

type Scope = 'all' | 'custom' | 'system' | 'used'

// Common OrcaSlicer material families, extended by every profile in the library.
const MATERIALS = [
    'PLA',
    'PLA+',
    'PLA-CF',
    'PLA-GF',
    'PETG',
    'PETG-CF',
    'PETG-GF',
    'PCTG',
    'ABS',
    'ABS-CF',
    'ASA',
    'ASA-CF',
    'TPU',
    'TPE',
    'PA',
    'PA6',
    'PA-CF',
    'PA12',
    'PC',
    'PC-CF',
    'PP',
    'PVA',
    'HIPS',
    'PET',
]

/** The ACE filament library (port of K2-OpenHost's CFS filament manager): profiles live in the driver. */
@Component({ components: { AceColorPicker, AceFilamentCard, AceOrcaPresetField } })
export default class AceFilamentManagerDialog extends Mixins(AceMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    /** Opens straight into a new profile with these values (unknown RFID tag, custom copy of a system profile). */
    @Prop({ type: Object, default: null }) readonly prefill!: Partial<AceFilament> | null

    mdiArrowLeft = mdiArrowLeft
    mdiAutorenew = mdiAutorenew
    mdiClose = mdiClose
    mdiContentCopy = mdiContentCopy
    mdiContentSave = mdiContentSave
    mdiDatabase = mdiDatabase
    mdiDatabaseSearch = mdiDatabaseSearch
    mdiDelete = mdiDelete
    mdiDotsVertical = mdiDotsVertical
    mdiInformationOutline = mdiInformationOutline
    mdiLockOutline = mdiLockOutline
    mdiMagnify = mdiMagnify
    mdiPencil = mdiPencil
    mdiPlus = mdiPlus
    mdiPrinter3dNozzleOutline = mdiPrinter3dNozzleOutline
    mdiRefresh = mdiRefresh
    mdiTagMultipleOutline = mdiTagMultipleOutline
    mdiTagOutline = mdiTagOutline
    mdiTrayArrowDown = mdiTrayArrowDown

    editing = false
    editingExisting = false
    formValid = true
    search = ''
    scope: Scope = 'all'
    brandFilter: string | null = null
    materialFilter: string | null = null
    presetId: string | null = null
    form: FilamentForm = this.blank()
    advancedPanel: number | null = null
    confirmDelete = false
    deleting: AceFilament | null = null
    brandsDialog = false
    newBrand = ''
    confirmBrandDelete = false
    brandDeleting: BrandRow | null = null
    brandMoveTo = ''
    orcaDialog = false
    orcaEditing: AceFilament | null = null
    orcaValue = ''
    orcaPresetsDialog = false
    orcaPresetForm: AceOrcaPreset = { id: '', name: '', type: '', vendor: '' }
    /** ID of the preset being edited, '' while adding. */
    orcaPresetEditing = ''

    get filaments(): AceFilament[] {
        return this.aceLibrary
    }

    get filamentsById(): Record<string, AceFilament> {
        return this.aceManager?.filaments ?? {}
    }

    get library(): AceFilamentLibrary | null {
        return this.aceManager?.filament_library ?? null
    }

    /** Writes need Klipper, and the driver refuses them while the library file is damaged. */
    get readOnly(): boolean {
        return !this.klipperReadyForGui || !!this.library?.error
    }

    get emptyLibraryText(): string {
        return this.aceManager?.filaments
            ? 'La libreria è vuota.'
            : 'Il driver ACE non pubblica la libreria filamenti: aggiornalo per usarla.'
    }

    /** Library file shown relative to printer_data, as in Mainsail's file manager. */
    get libraryFile(): string {
        const path = this.library?.path ?? ''
        const index = path.indexOf('/printer_data/')
        return index >= 0 ? path.substring(index + '/printer_data/'.length) : path
    }

    isSystem(filament: AceFilament): boolean {
        return aceIsSystem(filament)
    }

    get customCount(): number {
        return this.filaments.filter((item) => !aceIsSystem(item)).length
    }

    get systemCount(): number {
        return this.filaments.filter(aceIsSystem).length
    }

    get usageMap(): Record<string, string[]> {
        const map: Record<string, string[]> = {}
        for (const { slot } of this.aceAllSlots) {
            const id = aceNormalizeFilamentId(slot.filament_id)
            if (!id || this.aceSlotIsEmpty(slot)) continue
            ;(map[id] = map[id] ?? []).push(`T${slot.tool}`)
        }
        return map
    }

    usage(id: string): string[] {
        return this.usageMap[aceNormalizeFilamentId(id)] ?? []
    }

    get scopeItems(): { value: Scope; text: string; count: number }[] {
        return [
            { value: 'all', text: 'Tutti', count: this.filaments.length },
            { value: 'custom', text: 'Personalizzati', count: this.customCount },
            { value: 'system', text: 'Sistema', count: this.systemCount },
            {
                value: 'used',
                text: 'In uso',
                count: this.filaments.filter((item) => this.usage(item.id).length).length,
            },
        ]
    }

    get brandFilterOptions(): string[] {
        return Array.from(new Set(this.filaments.map((item) => (item.brand ?? '').trim()).filter(Boolean))).sort(
            (a, b) => a.localeCompare(b)
        )
    }

    get materialFilterOptions(): string[] {
        const values = this.filaments
            .filter((item) => !this.brandFilter || item.brand === this.brandFilter)
            .map((item) => (item.material ?? '').trim())
            .filter(Boolean)
        return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b))
    }

    get filteredFilaments(): AceFilament[] {
        const needle = (this.search ?? '').trim().toLocaleLowerCase()
        return this.filaments.filter((item) => {
            if (this.scope === 'custom' && aceIsSystem(item)) return false
            if (this.scope === 'system' && !aceIsSystem(item)) return false
            if (this.scope === 'used' && !this.usage(item.id).length) return false
            if (this.brandFilter && item.brand !== this.brandFilter) return false
            if (this.materialFilter && item.material !== this.materialFilter) return false
            if (!needle) return true
            return [item.id, item.brand, item.name, item.material, ...(item.rfid_codes ?? []), ...(item.aliases ?? [])]
                .join(' ')
                .toLocaleLowerCase()
                .includes(needle)
        })
    }

    /** Slots a profile can be assigned to: every slot holding a spool. */
    get assignTargets(): { tool: number; label: string; current: string; color: string }[] {
        const many = this.aceUnits.length > 1
        return this.aceAllSlots
            .filter(({ slot }) => !this.aceSlotIsEmpty(slot))
            .map(({ unit, slot }) => ({
                tool: slot.tool,
                label: `T${slot.tool}${many ? ` · ACE ${unit.index + 1}, slot ${slot.index + 1}` : ` · slot ${slot.index + 1}`}`,
                current: this.aceSlotMaterial(slot) || 'Non impostato',
                color: this.aceSlotColor(slot),
            }))
    }

    get presetItems(): { value: string; text: string; name: string; detail: string; color: string }[] {
        return this.filaments.map((item) => ({
            value: item.id,
            name: item.name || item.id,
            detail: `${item.brand || 'Generico'} · ${item.material} · ${aceFilamentSource(item).text} · ${item.id}`,
            text: `${item.name || item.id} · ${item.brand || 'Generico'} · ${item.material} · ${item.id}`,
            color: this.color(item.color),
        }))
    }

    get materialOptions(): string[] {
        const values = new Set<string>([...MATERIALS, ...ACE_MATERIALS])
        for (const filament of this.filaments) if (filament.material) values.add(filament.material)
        if (this.form.material) values.add(this.form.material)
        return Array.from(values).sort((a, b) => a.localeCompare(b))
    }

    get editorTitle(): string {
        return this.editingExisting ? 'Modifica filamento' : 'Nuovo filamento'
    }

    get tempRange(): number[] {
        const min = this.validNumber(this.form.min_temp) ? Number(this.form.min_temp) : this.form.target_temp - 20
        const max = this.validNumber(this.form.max_temp) ? Number(this.form.max_temp) : this.form.target_temp + 20
        return [min, max]
    }

    set tempRange(value: number[]) {
        this.form.min_temp = value[0]
        this.form.max_temp = value[1]
    }

    numberOrNull(value: unknown): number | null {
        return this.validNumber(value) ? Number(value) : null
    }

    get previewFilament(): AceFilament {
        return {
            id: this.form.id,
            material: this.form.material,
            color: this.form.color,
            brand: this.form.brand,
            name: this.form.name,
            target_temp: this.numberOrNull(this.form.target_temp),
            min_temp: this.numberOrNull(this.form.min_temp),
            max_temp: this.numberOrNull(this.form.max_temp),
            bed_temp: this.numberOrNull(this.form.bed_temp),
            pressure_advance: this.numberOrNull(this.form.pressure_advance),
            max_flow: this.numberOrNull(this.form.max_flow),
            nominal_length_m: this.numberOrNull(this.form.nominal_length_m),
            nominal_weight_g: this.numberOrNull(this.form.nominal_weight_g),
            rfid_codes: this.form.rfid_codes,
            aliases: this.form.aliases,
            spoolman_id: this.numberOrNull(this.form.spoolman_id),
            source: 'user',
        }
    }

    get previewBadges(): AceFilamentCardBadge[] {
        const badges: AceFilamentCardBadge[] = [{ text: 'Personalizzato', kind: 'info' }]
        if (this.form.rfid_codes.length) badges.push({ text: `RFID ${this.form.rfid_codes.join(', ')}` })
        return badges
    }

    get rules() {
        const empty = (value: unknown) => value === null || value === '' || value === undefined
        return {
            required: (value: unknown) => (!empty(value) && String(value).trim() !== '') || 'Obbligatorio',
            maxLength: (length: number) => (value: unknown) =>
                String(value ?? '').length <= length || `Al massimo ${length} caratteri`,
            temp: (min: number, max: number) => (value: unknown) =>
                empty(value) || (Number(value) >= min && Number(value) <= max) || `Tra ${min} e ${max} °C`,
            rangeOrder: () =>
                !this.validNumber(this.form.min_temp) ||
                !this.validNumber(this.form.max_temp) ||
                Number(this.form.min_temp) <= Number(this.form.max_temp) ||
                'La minima non può superare la massima',
            targetInRange: () => {
                const target = Number(this.form.target_temp)
                if (this.validNumber(this.form.min_temp) && target < Number(this.form.min_temp))
                    return 'Sotto la minima'
                if (this.validNumber(this.form.max_temp) && target > Number(this.form.max_temp))
                    return 'Sopra la massima'
                return true
            },
            idFormat: (value: unknown) =>
                this.editingExisting || aceFilamentIdValid(value) || 'Solo lettere, cifre e . _ + - (max 64)',
            uniqueId: (value: unknown) => {
                if (this.editingExisting) return true
                const existing = this.filamentsById[aceNormalizeFilamentId(value)]
                if (!existing) return true
                return aceIsSystem(existing)
                    ? 'Questo ID appartiene a un profilo di sistema'
                    : 'Un profilo personalizzato usa già questo ID (verrebbe sovrascritto)'
            },
            pressureAdvance: (value: unknown) =>
                empty(value) || (Number(value) >= 0 && Number(value) <= 2) || 'Tra 0 e 2',
            maxFlow: (value: unknown) =>
                empty(value) || (Number(value) >= 0.1 && Number(value) <= 200) || 'Tra 0,1 e 200 mm³/s',
            nominalLength: (value: unknown) =>
                empty(value) || (Number(value) >= 1 && Number(value) <= 10000) || 'Tra 1 e 10000 m',
            nominalWeight: (value: unknown) =>
                empty(value) || (Number(value) >= 1 && Number(value) <= 10000) || 'Tra 1 e 10000 g',
        }
    }

    get valid(): boolean {
        const rules = this.rules
        const checks = [
            rules.required(this.form.id),
            rules.idFormat(this.form.id),
            rules.uniqueId(this.form.id),
            rules.required(this.form.material),
            rules.maxLength(32)(this.form.material),
            rules.maxLength(64)(this.form.brand),
            rules.maxLength(128)(this.form.name),
            rules.required(this.form.target_temp),
            rules.temp(170, 350)(this.form.target_temp),
            rules.temp(0, 500)(this.form.min_temp),
            rules.temp(0, 500)(this.form.max_temp),
            rules.temp(0, 150)(this.form.bed_temp),
            rules.rangeOrder(),
            rules.targetInRange(),
            rules.pressureAdvance(this.form.pressure_advance),
            rules.maxFlow(this.form.max_flow),
            rules.nominalLength(this.form.nominal_length_m),
            rules.nominalWeight(this.form.nominal_weight_g),
            aceOrcaIdValid(this.form.orca_filament_id),
        ]
        return checks.every((check) => check === true)
    }

    cardBadges(filament: AceFilament): AceFilamentCardBadge[] {
        const source = aceFilamentSource(filament)
        const badges: AceFilamentCardBadge[] = [aceIsSystem(filament) ? source : { ...source, kind: 'info' }]
        const used = this.usage(filament.id)
        if (used.length) badges.push({ text: `In uso · ${used.join(', ')}`, kind: 'success' })
        const codes = filament.rfid_codes ?? []
        if (codes.length) {
            const shown = codes.length > 3 ? `${codes.slice(0, 3).join(', ')} +${codes.length - 3}` : codes.join(', ')
            badges.push({ text: `RFID ${shown}`, title: `Codici RFID: ${codes.join(', ')}` })
        }
        if (this.validNumber(filament.nominal_length_m)) {
            badges.push({
                text: `${Number(filament.nominal_length_m).toFixed(0)} m`,
                title: 'Lunghezza della bobina impostata nel profilo',
            })
        } else if (this.validNumber(filament.nominal_weight_g)) {
            badges.push({
                text: `${Number(filament.nominal_weight_g).toFixed(0)} g`,
                title: 'Peso netto della bobina impostato nel profilo',
            })
        }
        const orca = aceOrcaBadge(filament, this.orcaPresets)
        if (orca) badges.push(orca)
        return badges
    }

    // Migration from the old Mainsail-side library --------------------------------------------------------------

    get legacyFilaments(): AceLegacyFilament[] {
        const value = this.$store.state.gui.ace?.filaments
        return Array.isArray(value) ? value : []
    }

    get legacyCount(): number {
        if (this.$store.state.gui.ace?.filamentsMigrated) return 0
        return this.aceManager?.filaments ? this.legacyFilaments.length : 0
    }

    migrate(): void {
        if (this.readOnly) return
        const commands = aceMigrationCommands(this.legacyFilaments, Object.keys(this.filamentsById))
        if (commands.length) this.aceSend(commands.join('\n'))
        this.dismissMigration()
        this.$toast.success(`${commands.length} profili importati nella libreria della stampante`)
    }

    dismissMigration(): void {
        this.$store.dispatch('gui/saveSetting', { name: 'ace.filamentsMigrated', value: true })
    }

    // OrcaSlicer presets ---------------------------------------------------------------------------------------

    get customOrcaPresets(): AceOrcaPreset[] {
        return aceOrcaUserPresets(this.$store.state.gui.ace?.customOrcaPresets)
    }

    get orcaPresets(): AceOrcaPreset[] {
        return aceOrcaPresetsWithUser(this.aceManager?.orca_presets, this.customOrcaPresets)
    }

    get orcaPresetIdError(): string {
        const id = (this.orcaPresetForm.id ?? '').trim()
        if (!id) return ''
        if (!aceOrcaIdValid(id)) return 'Solo lettere, cifre e . _ + - (max 40)'
        if (id !== this.orcaPresetEditing && this.customOrcaPresets.some((preset) => preset.id === id)) {
            return 'Già presente nei tuoi preset'
        }
        return ''
    }

    get orcaPresetFormValid(): boolean {
        return !!(this.orcaPresetForm.id ?? '').trim() && !this.orcaPresetIdError
    }

    orcaPresetMeta(preset: AceOrcaPreset): string {
        const used = this.filaments.filter((filament) => filament.orca_filament_id === preset.id).length
        const kind = [preset.vendor, preset.type].filter(Boolean).join(' ')
        return [preset.id, kind, used ? `usato da ${used} ${used === 1 ? 'filamento' : 'filamenti'}` : '']
            .filter(Boolean)
            .join(' · ')
    }

    openOrcaPresets(): void {
        this.resetOrcaPresetForm()
        this.orcaPresetsDialog = true
    }

    resetOrcaPresetForm(): void {
        this.orcaPresetForm = { id: '', name: '', type: '', vendor: '' }
        this.orcaPresetEditing = ''
    }

    saveCustomOrcaPresets(presets: AceOrcaPreset[]): void {
        const value = aceOrcaUserPresets(presets).map(({ id, name, type, vendor }) => ({ id, name, type, vendor }))
        this.$store.dispatch('gui/saveSetting', { name: 'ace.customOrcaPresets', value })
    }

    saveOrcaPreset(): void {
        if (!this.orcaPresetFormValid) return
        const preset = { ...this.orcaPresetForm, id: this.orcaPresetForm.id.trim() }
        const kept = this.customOrcaPresets.filter(
            (item) => item.id !== this.orcaPresetEditing && item.id !== preset.id
        )
        this.saveCustomOrcaPresets([...kept, preset])
        this.resetOrcaPresetForm()
    }

    editOrcaPreset(preset: AceOrcaPreset): void {
        this.orcaPresetForm = { id: preset.id, name: preset.name, type: preset.type, vendor: preset.vendor }
        this.orcaPresetEditing = preset.id
    }

    deleteOrcaPreset(preset: AceOrcaPreset): void {
        this.saveCustomOrcaPresets(this.customOrcaPresets.filter((item) => item.id !== preset.id))
        if (this.orcaPresetEditing === preset.id) this.resetOrcaPresetForm()
    }

    /** Default OrcaSlicer ID of the profile being edited ('' for a new one: the driver derives it on save). */
    get formOrcaDefault(): string {
        if (!this.editingExisting) return ''
        return this.filamentsById[this.form.id]?.orca_filament_id_default ?? ''
    }

    get orcaValid(): boolean {
        return aceOrcaIdValid(this.orcaValue)
    }

    editOrca(filament: AceFilament): void {
        if (this.readOnly) return
        this.orcaEditing = filament
        this.orcaValue = filament.orca_filament_id ?? ''
        this.orcaDialog = true
    }

    saveOrca(): void {
        const filament = this.orcaEditing
        this.orcaDialog = false
        if (!filament || this.readOnly || !this.orcaValid) return
        const command = aceOrcaCommand(filament, this.orcaValue)
        if (command) this.aceSend(command)
    }

    reloadLibrary(): void {
        this.aceSend('ACE_FILAMENT_RELOAD')
    }

    // Brands ---------------------------------------------------------------------------------------------------

    /** Brands added by the user, kept in Mainsail's settings (Moonraker DB, namespace mainsail). */
    get customBrands(): string[] {
        const value = this.$store.state.gui.ace?.customBrands
        return Array.isArray(value) ? value.filter((item: unknown) => typeof item === 'string' && item.trim()) : []
    }

    get brandOptions(): string[] {
        return this.brandRows.map((row) => row.name)
    }

    get brandRows(): BrandRow[] {
        const rows = new Map<string, BrandRow>()
        const row = (name: string): BrandRow => {
            const key = name.toLocaleLowerCase()
            let item = rows.get(key)
            if (!item) {
                item = { key, name, systemCount: 0, customCount: 0, saved: false, deletable: false, meta: '' }
                rows.set(key, item)
            }
            return item
        }
        for (const filament of this.filaments) {
            const name = (filament.brand ?? '').trim()
            if (!name) continue
            const item = row(name)
            if (aceIsSystem(filament)) item.systemCount++
            else item.customCount++
        }
        for (const name of this.customBrands) row(name.trim()).saved = true
        for (const item of rows.values()) {
            // System catalog brands are read only; brands of custom profiles move those profiles first.
            item.deletable = !item.systemCount && (!item.customCount || !this.readOnly)
            const parts: string[] = []
            if (item.systemCount) parts.push(`Catalogo di sistema · ${item.systemCount} profili · bloccata`)
            if (item.customCount) {
                parts.push(
                    `Usata da ${item.customCount} ${item.customCount === 1 ? 'profilo personalizzato' : 'profili personalizzati'}`
                )
            }
            if (item.saved)
                parts.push(
                    item.systemCount || item.customCount ? 'Aggiunta da te' : 'Aggiunta da te · non ancora usata'
                )
            item.meta = parts.join(' · ')
        }
        return Array.from(rows.values()).sort((a, b) => a.name.localeCompare(b.name))
    }

    get newBrandError(): string {
        const name = this.newBrand.trim()
        if (!name) return ''
        if (name.length > 64) return 'Al massimo 64 caratteri'
        if (this.brandRows.some((row) => row.key === name.toLocaleLowerCase())) return 'Questa marca è già nella lista'
        return ''
    }

    get newBrandValid(): boolean {
        return this.newBrand.trim() !== '' && this.newBrandError === ''
    }

    openBrands(): void {
        this.newBrand = ''
        this.brandsDialog = true
    }

    saveCustomBrands(brands: string[]): void {
        const unique = new Map<string, string>()
        for (const brand of brands) {
            const name = brand.trim()
            if (name && !unique.has(name.toLocaleLowerCase())) unique.set(name.toLocaleLowerCase(), name)
        }
        const value = Array.from(unique.values()).sort((a, b) => a.localeCompare(b))
        this.$store.dispatch('gui/saveSetting', { name: 'ace.customBrands', value })
    }

    addBrand(): void {
        if (!this.newBrandValid) return
        const name = this.newBrand.trim()
        this.saveCustomBrands([...this.customBrands, name])
        if (this.editing && !(this.form.brand ?? '').trim()) this.form.brand = name
        this.newBrand = ''
    }

    deleteBrand(name: string): void {
        const row = this.brandRows.find((item) => item.key === name.toLocaleLowerCase())
        if (!row?.deletable) return
        if (row.customCount) {
            this.brandDeleting = row
            this.brandMoveTo = ''
            this.confirmBrandDelete = true
            return
        }
        this.saveCustomBrands(this.customBrands.filter((item) => item.trim().toLocaleLowerCase() !== row.key))
    }

    get brandDeletingProfiles(): AceFilament[] {
        const key = this.brandDeleting?.key
        if (!key) return []
        return this.filaments.filter(
            (item) => !aceIsSystem(item) && (item.brand ?? '').trim().toLocaleLowerCase() === key
        )
    }

    get brandMoveOptions(): string[] {
        return this.brandOptions.filter((name) => name.toLocaleLowerCase() !== this.brandDeleting?.key)
    }

    /** Moves the custom profiles of the deleted brand to another brand (or none), then drops the brand. */
    removeBrand(): void {
        const row = this.brandDeleting
        this.confirmBrandDelete = false
        if (!row || row.systemCount || this.readOnly) return
        const typed = (this.brandMoveTo ?? '').trim()
        if (typed.toLocaleLowerCase() === row.key) return
        // Reuse the spelling of an existing brand ("sunlu" -> "SUNLU").
        const target = this.brandRows.find((item) => item.key === typed.toLocaleLowerCase())?.name ?? typed
        // ACE_FILAMENT_SET is a partial update: only the brand changes.
        const scripts = this.brandDeletingProfiles.map((filament) =>
            aceFilamentSetCommand(filament.id, { brand: target })
        )
        if (scripts.length) this.aceSend(scripts.join('\n'))
        const kept = this.customBrands.filter((item) => item.trim().toLocaleLowerCase() !== row.key)
        if (target && !this.brandRows.some((item) => item.key === target.toLocaleLowerCase() && item.systemCount)) {
            kept.push(target)
        }
        this.saveCustomBrands(kept)
        if ((this.form.brand ?? '').trim().toLocaleLowerCase() === row.key) this.form.brand = target
        if ((this.brandFilter ?? '').toLocaleLowerCase() === row.key) this.brandFilter = null
        this.brandDeleting = null
    }

    onBrandMoveTyped(value: string | null): void {
        if (typeof value === 'string') this.brandMoveTo = value
    }

    /** Library filtered on the custom profiles of a brand, to change or delete them. */
    showBrandProfiles(name: string): void {
        this.brandsDialog = false
        this.editing = false
        this.search = ''
        this.materialFilter = null
        this.brandFilter =
            this.brandFilterOptions.find((item) => item.toLocaleLowerCase() === name.toLocaleLowerCase()) ?? name
        this.scope = 'custom'
    }

    /** Typed text counts right away, without Enter or leaving the field. */
    onBrandTyped(value: string | null): void {
        if (typeof value === 'string') this.form.brand = value
    }

    onMaterialTyped(value: string | null): void {
        if (typeof value === 'string') this.form.material = value
    }

    // Editor ---------------------------------------------------------------------------------------------------

    validNumber(value: unknown): boolean {
        return aceValidNumber(value)
    }

    color(value: string): string {
        return /^#[0-9a-f]{6}$/i.test(value ?? '') ? value.toUpperCase() : '#808080'
    }

    blank(): FilamentForm {
        return {
            id: '',
            material: 'PLA',
            color: '#808080',
            brand: '',
            name: '',
            target_temp: 220,
            min_temp: null,
            max_temp: null,
            bed_temp: null,
            pressure_advance: null,
            max_flow: null,
            nominal_length_m: null,
            nominal_weight_g: null,
            rfid_codes: [],
            aliases: [],
            spoolman_id: null,
            orca_filament_id: '',
        }
    }

    suggestId(): string {
        return aceSuggestFilamentId(Object.keys(this.filamentsById))
    }

    clearFilters(): void {
        this.search = ''
        this.brandFilter = null
        this.materialFilter = null
        this.scope = 'all'
    }

    fromFilament(filament: Partial<AceFilament>): FilamentForm {
        const blank = this.blank()
        return {
            id: filament.id ?? '',
            material: filament.material || blank.material,
            color: this.color(filament.color ?? ''),
            brand: filament.brand ?? '',
            name: filament.name ?? '',
            target_temp: this.validNumber(filament.target_temp) ? Number(filament.target_temp) : blank.target_temp,
            min_temp: filament.min_temp ?? null,
            max_temp: filament.max_temp ?? null,
            bed_temp: filament.bed_temp ?? null,
            pressure_advance: filament.pressure_advance ?? null,
            max_flow: filament.max_flow ?? null,
            nominal_length_m: filament.nominal_length_m ?? null,
            nominal_weight_g: filament.nominal_weight_g ?? null,
            rfid_codes: [...(filament.rfid_codes ?? [])],
            aliases: [...(filament.aliases ?? [])],
            spoolman_id: filament.spoolman_id ?? null,
            orca_filament_id: filament.orca_filament_id ?? '',
        }
    }

    openEditor(form: FilamentForm, existing: boolean): void {
        this.form = form
        this.presetId = null
        // RFID codes in view when the editor opens for a tag.
        this.advancedPanel = !existing && form.rfid_codes.length ? 0 : null
        this.editingExisting = existing
        this.editing = true
    }

    createNew(): void {
        this.openEditor({ ...this.blank(), id: this.suggestId() }, false)
    }

    duplicate(filament: AceFilament): void {
        if (this.readOnly) return
        const form = this.fromFilament(filament)
        form.id = this.suggestId()
        form.name = aceIsSystem(filament) ? form.name : `${form.name || filament.id} copia`
        form.rfid_codes = []
        form.aliases = []
        form.spoolman_id = null
        this.openEditor(form, false)
    }

    edit(filament: AceFilament): void {
        if (aceIsSystem(filament)) return
        this.openEditor(this.fromFilament(filament), true)
    }

    applyPreset(id: string | null): void {
        if (!id) return
        const preset = this.filamentsById[id]
        if (!preset) return
        const keep = { id: this.form.id, rfid_codes: this.form.rfid_codes, color: this.form.color }
        this.form = { ...this.fromFilament(preset), ...keep, aliases: [], spoolman_id: null }
        if (keep.color === '#808080') this.form.color = this.color(preset.color)
    }

    save(): void {
        if (this.readOnly || !this.valid) return
        const brand = (this.form.brand ?? '').trim()
        // A new brand typed here joins the brand list, so it stays available after its profiles are gone.
        if (
            brand &&
            !this.brandRows.some((row) => row.key === brand.toLocaleLowerCase() && (row.saved || row.systemCount))
        ) {
            this.saveCustomBrands([...this.customBrands, brand])
        }
        const id = aceNormalizeFilamentId(this.form.id)
        const existing = this.editingExisting ? this.filamentsById[id] : undefined
        const orcaId = (this.form.orca_filament_id ?? '').trim()
        let script = aceFilamentSetCommand(id, {
            material: (this.form.material ?? '').trim(),
            color: this.form.color,
            brand,
            name: this.form.name,
            target_temp: this.numberOrNull(this.form.target_temp),
            min_temp: this.numberOrNull(this.form.min_temp),
            max_temp: this.numberOrNull(this.form.max_temp),
            bed_temp: this.numberOrNull(this.form.bed_temp),
            pressure_advance: this.numberOrNull(this.form.pressure_advance),
            max_flow: this.numberOrNull(this.form.max_flow),
            nominal_length_m: this.numberOrNull(this.form.nominal_length_m),
            nominal_weight_g: this.numberOrNull(this.form.nominal_weight_g),
            rfid_codes: this.form.rfid_codes,
            aliases: this.form.aliases,
            spoolman_id: this.numberOrNull(this.form.spoolman_id),
            // A new profile has no default yet: the driver keeps a chosen preset equal to it as default.
            orca_id: existing || !orcaId ? undefined : orcaId,
        })
        const orca = existing ? aceOrcaCommand(existing, orcaId) : null
        if (orca) script += `\n${orca}`
        this.aceSend(script)
        this.editing = false
    }

    assign(filament: AceFilament, tool: number): void {
        if (!this.klipperReadyForGui) return
        this.aceSend(aceSlotAssignCommand(tool, filament.id), `ace_slot_${tool}`)
    }

    askDelete(filament: AceFilament): void {
        if (this.readOnly || aceIsSystem(filament)) return
        this.deleting = filament
        this.confirmDelete = true
    }

    remove(): void {
        const filament = this.deleting
        this.confirmDelete = false
        if (!filament || this.readOnly || aceIsSystem(filament)) return
        this.aceSend(aceFilamentDeleteCommand(filament.id))
    }

    close(): void {
        this.editing = false
        this.showDialog = false
    }

    @Watch('brandFilter')
    onBrandFilterChanged(): void {
        if (this.materialFilter && !this.materialFilterOptions.includes(this.materialFilter)) {
            this.materialFilter = null
        }
    }

    @Watch('showDialog', { immediate: true })
    onShowDialogChanged(open: boolean): void {
        if (!open) return
        this.editing = false
        if (this.prefill && !this.readOnly)
            this.openEditor({ ...this.fromFilament(this.prefill), id: this.suggestId() }, false)
    }
}
</script>

<style scoped>
.ace-lib-title {
    flex-wrap: nowrap;
}

.ace-lib-heading {
    min-width: 0;
    line-height: 1.2;
}

.ace-lib-subtitle {
    font-size: 0.78rem;
    font-weight: 400;
    opacity: 0.7;
}

.ace-lib-body {
    padding-top: 16px !important;
}

.ace-lib-migrate {
    gap: 6px;
}

.ace-lib-toolbar {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
    gap: 10px;
}

.ace-lib-scopes {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin: 6px 0 8px;
}

.ace-lib-count {
    margin-left: 6px;
    padding: 0 6px;
    border-radius: 8px;
    background: rgba(128, 128, 128, 0.2);
    font-size: 0.7rem;
}

.ace-lib-shown {
    font-size: 0.76rem;
    opacity: 0.7;
}

.ace-lib-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
    gap: 10px;
}

.ace-lib-more {
    align-self: flex-start;
}

.ace-lib-dot {
    display: inline-block;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.6);
}

.ace-lib-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 48px 0;
    opacity: 0.8;
}

.ace-lib-actions {
    flex-wrap: wrap;
    gap: 8px;
}

.ace-lib-hint {
    font-size: 0.74rem;
    opacity: 0.7;
}

/* Editor ------------------------------------------------------------------- */
.ace-editor {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 20px;
    align-items: start;
}

.ace-editor-section {
    margin-bottom: 18px;
}

.ace-editor-section h3 {
    margin-bottom: 10px;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.75;
}

.ace-editor-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 12px;
}

.ace-editor-temps {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    column-gap: 12px;
}

.ace-editor-wide {
    grid-column: 1 / -1;
}

.ace-editor-temps .ace-editor-wide {
    margin-bottom: 14px;
}

.ace-editor-advanced {
    border: 1px solid rgba(128, 128, 128, 0.28);
    border-radius: 8px;
}

.ace-editor-preview {
    position: sticky;
    top: 0;
}

.ace-editor-preview-label {
    margin-bottom: 8px;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.75;
}

.ace-editor-preview-note,
.ace-orca-note {
    margin-top: 10px;
    font-size: 0.74rem;
    opacity: 0.7;
}

.ace-editor-brands-btn {
    margin-top: -4px;
}

/* My OrcaSlicer presets ----------------------------------------------------- */
.ace-orca-user-form {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 10px;
    margin-bottom: 14px;
}

.ace-orca-user-actions {
    display: flex;
    grid-column: 1 / -1;
    justify-content: flex-end;
    gap: 8px;
}

/* Brands ------------------------------------------------------------------- */
.ace-brands-body {
    padding-top: 16px !important;
}

.ace-brands-add {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    margin-bottom: 14px;
}

.ace-brands-add .v-btn {
    height: 40px !important;
}

.ace-brands-list {
    display: grid;
    gap: 6px;
}

.ace-brands-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    padding: 6px 6px 6px 12px;
    border: 1px solid rgba(128, 128, 128, 0.22);
    border-radius: 10px;
    background: rgba(128, 128, 128, 0.04);
}

.ace-brands-row--custom {
    border-color: var(--v-info-base);
    background: rgba(128, 128, 128, 0.08);
}

.ace-brands-icon {
    opacity: 0.7;
}

.ace-brands-text {
    flex: 1 1 auto;
    min-width: 0;
}

.ace-brands-name {
    overflow: hidden;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ace-brands-meta {
    font-size: 0.74rem;
    opacity: 0.75;
}

.ace-brands-profiles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.ace-brands-profile {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px 2px 6px;
    border: 1px solid rgba(128, 128, 128, 0.35);
    border-radius: 12px;
    font-size: 0.78rem;
}

.ace-brands-note {
    font-size: 0.74rem;
    opacity: 0.7;
}

@media (max-width: 860px) {
    .ace-lib-toolbar {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }

    .ace-lib-search {
        grid-column: 1 / -1;
    }

    .ace-editor {
        grid-template-columns: minmax(0, 1fr);
    }

    .ace-editor-preview {
        position: static;
        order: -1;
    }

    .ace-editor-temps {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 600px) {
    .ace-lib-hint {
        display: none;
    }

    .ace-orca-user-form {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media (max-width: 480px) {
    .ace-editor-grid,
    .ace-editor-temps {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
