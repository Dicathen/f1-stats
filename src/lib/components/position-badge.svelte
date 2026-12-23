<script lang="ts">
	let { position, medals = false }: { position: string; medals?: boolean } = $props();

	const MEDALS = ['#FFD700', '#C0C0C0', '#CD7F32'];
	const medal = $derived(medals ? MEDALS[parseInt(position, 10) - 1] : undefined);
</script>

<div
	class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full font-bold {medal
		? 'text-primary-foreground'
		: 'text-foreground'}"
	style="background-color: {medal ?? 'var(--color-muted)'}"
>
	{position}
</div>
